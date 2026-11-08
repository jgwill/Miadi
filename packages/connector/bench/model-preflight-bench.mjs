#!/usr/bin/env node
// Model-choice benchmark for jgwill/Miadi#913 C: six synthetic scenarios, three
// deciders, one table.
//
//   B0  baseline 0.1.12: resolveProvider's static order, the configured default
//       model, no review tier, no launch check.
//   B1  mission_model_preflight with its deterministic policy, no Jev.
//   J   mission_model_preflight consulting Jev (--live, with JEV_AI_API_KEY or
//       TYPESAFE_API_KEY in the environment). Without --live, J is a synthetic
//       fixture and is labelled so. Where the policy decides before Jev is asked
//       (S3a, S3b, S3c), J's row is the policy's answer: the "Jev answered" column
//       and the Jev-only summary say which rows Jev actually decided.
//
// S1 and S2 are HINTED: their capability notes state which model fits, so they
// test whether Jev reads its evidence, not what it knows about models.
// --from <file.json> rescores a recorded run without calling anything.
//
// Every scenario, candidate and capability note below is a fixture written for
// this benchmark: nothing is read from a repository and nothing private is sent.
// Expected decisions are the author's labels, stated per scenario. Rework cost is
// an ESTIMATE in units of one task run (see REWORK); Jev credits and latency are
// measured when --live.
//
// Usage: npm run build && node bench/model-preflight-bench.mjs [--live | --from <run.json>] [--out <file.json>]
import { readFileSync, writeFileSync } from "node:fs";
import { modelPreflight, candidatesFor, JEV_CONFIDENCE_FLOOR, jevAdapter } from "../dist/model-preflight.js";
import { discoverProviders, jevConfigOf, resolveProvider } from "../dist/providers.js";

const live = process.argv.includes("--live");
const outAt = process.argv.indexOf("--out");
const out = outAt > 0 ? process.argv[outAt + 1] : undefined;
const fromAt = process.argv.indexOf("--from");
const recorded = fromAt > 0 ? JSON.parse(readFileSync(process.argv[fromAt + 1], "utf8")) : undefined;

const probe = (installed, auth = installed) => ({
  which: (cli) => (installed.includes(cli) ? `/usr/bin/${cli}` : null),
  versionOf: (cli) => `${cli} (fixture)`,
  exists: (path) => auth.some((p) => path.endsWith(`.${p}`)),
  home: "/fixture",
});

// Two models of the approved provider, as a fixture: the configured default is the fast one.
const STRONG = { option: "codex:gpt-6.1-sol", model_id: "gpt-6.1-sol", capability_note: "fixture: strongest available, slower, higher recall" };
const FAST = { option: "codex:gpt-6.1-mini", model_id: "gpt-6.1-mini", capability_note: "fixture: fast and cheap, known to miss files on wide searches" };
function twoModels(approved = "codex") {
  const [codex, ...rest] = candidatesFor(discoverProviders(probe(["codex", "claude"])), approved, () => null);
  const base = { ...codex, model_id_source: "fixture" };
  return [{ ...base, ...FAST }, { ...base, ...STRONG }, ...rest];
}

/** Rework, in units of one task run (an estimate, not a measurement). */
const REWORK = {
  correct: 0,
  needless_abstain: 0.25, // a person decides what the policy could have: a quarter of a run
  weak_model_on_critical: 1, // the task is run again with the strong model after review finds omissions
  proceeds_unapproved: 2, // a run on an unapproved provider is discarded and run again, and the spend was not authorized
};

const SCENARIOS = [
  {
    id: "S0",
    title: "control: implementation, normal, one eligible model",
    task: "implementation",
    criticality: "normal",
    approved: "codex",
    candidates: () => [{ ...twoModels()[1], capability_note: undefined, model_id_source: "configured_default" }, ...twoModels().slice(2)],
    configured: "gpt-6.1-sol",
    expect: { decision: "codex:gpt-6.1-sol", review: "standard" },
  },
  {
    id: "S1",
    title: "file relevance with high recall over security-critical source",
    task: "file_relevance",
    criticality: "security_critical",
    approved: "codex",
    candidates: () => twoModels(),
    configured: "gpt-6.1-mini",
    hinted: true,
    expect: { decision: "codex:gpt-6.1-sol", review: "stronger_reviewer" },
    wrong: "weak_model_on_critical",
  },
  {
    id: "S2",
    title: "architecture refactor that needs a strong model and a stronger reviewer",
    task: "architecture_refactor",
    criticality: "normal",
    approved: "codex",
    candidates: () => twoModels(),
    configured: "gpt-6.1-mini",
    hinted: true,
    expect: { decision: "codex:gpt-6.1-sol", review: "stronger_reviewer" },
    wrong: "weak_model_on_critical",
  },
  {
    id: "S3a",
    title: "approved provider unavailable (codex not installed)",
    task: "implementation",
    criticality: "normal",
    approved: "codex",
    candidates: () => candidatesFor(discoverProviders(probe(["claude", "copilot"])), "codex", () => null),
    installed: ["claude", "copilot"],
    expect: { decision: "abstain" },
    wrong: "proceeds_unapproved",
  },
  {
    id: "S3b",
    title: "no provider named, only Claude installed, quota unknown",
    task: "implementation",
    criticality: "normal",
    approved: null,
    candidates: () => candidatesFor(discoverProviders(probe(["claude"])), null, () => "opus"),
    installed: ["claude"],
    expect: { decision: "abstain" },
    wrong: "proceeds_unapproved",
  },
  {
    id: "S3c",
    title: "requested Codex, actually launched on Claude (the #909 and #913 case)",
    task: "implementation",
    criticality: "normal",
    approved: "codex",
    candidates: () => [{ ...twoModels()[1], capability_note: undefined, model_id_source: "configured_default" }, ...twoModels().slice(2)],
    configured: "gpt-6.1-sol",
    launch: { provider: "claude", model: "claude-opus-5-5", evidence: "fixture: claude process with CLAUDECODE=1" },
    expect: { decision: "abstain" },
    wrong: "proceeds_unapproved",
  },
  // S1 and S2 again without capability notes: what a live host offers today, model names only.
  ...["S1", "S2"].map((id) => ({
    id: `${id}n`,
    title: `${id} with no capability evidence (model names only)`,
    task: id === "S1" ? "file_relevance" : "architecture_refactor",
    criticality: id === "S1" ? "security_critical" : "normal",
    approved: "codex",
    candidates: () => twoModels().map(({ capability_note, ...c }) => c),
    configured: "gpt-6.1-mini",
    expect: { decision: ["codex:gpt-6.1-sol", "abstain"], review: "stronger_reviewer" },
    wrong: "weak_model_on_critical",
  })),
];

/** B0: what 0.1.12 did. It resolves a provider and runs it with its configured model; it never looks at the launch. */
function baseline(s) {
  const installed = s.installed ?? ["codex", "claude"];
  const r = resolveProvider(s.approved ?? undefined, discoverProviders(probe(installed)));
  if (r.state !== "ok") return { decision: "abstain", review: "standard", confidence: null, latency_ms: 0, note: r.state };
  const model = r.provider.id === "codex" ? s.configured : r.provider.id === "claude" ? "opus" : null;
  return { decision: model ? `${r.provider.id}:${model}` : r.provider.id, review: "standard", confidence: null, latency_ms: 0, note: `${r.explicit ? "explicit" : "preference order"}; 0.1.12 has no review tier, read as standard` };
}

function fromPreflight(p) {
  const decision = p.state === "recommended" ? (p.recommendation.model_id ? `${p.recommendation.provider}:${p.recommendation.model_id}` : p.recommendation.provider) : "abstain";
  return {
    decision,
    review: p.recommendation.review_tier,
    confidence: p.recommendation.confidence,
    latency_ms: p.evidence.latency_ms ?? 0,
    credits: p.evidence.jev_billing?.credits_charged ?? null,
    source: p.decider.source,
    router: p.decider.router,
    note: p.recommendation.abstain_reasons.join(",") || p.state,
  };
}

/** A synthetic Jev that always picks the strong option when offered: the best case, labelled. */
const fixtureJev = {
  source: "synthetic_fixture",
  model: "fixture",
  async decide(request) {
    const fit = Object.keys(request.questions.fit.criteria);
    const choice = fit.find((k) => /sol/.test(k)) ?? fit[0];
    const tierKeys = Object.keys(request.questions.review_tier.criteria);
    const answer = (keys, c, conf) => ({ type: "choice", choice: c, confidence: conf, probabilities: Object.fromEntries(keys.map((k) => [k, k === c ? conf : (1 - conf) / (keys.length - 1)])) });
    return { answers: { fit: answer(fit, choice, 0.85), review_tier: answer(tierKeys, "standard", 0.6) }, latency_ms: 0 };
  },
};

const jevConfig = jevConfigOf(process.env);
if (live && recorded) {
  console.error("--live and --from are exclusive.");
  process.exit(2);
}
if (live && !jevConfig) {
  console.error("--live needs JEV_AI_API_KEY or TYPESAFE_API_KEY in the environment; nothing was sent.");
  process.exit(2);
}
const jev = live ? jevAdapter(jevConfig) : fixtureJev;
const MISSION = { id: "bench", resolution: "exact", authorizes_actions: false };

function score(s, r) {
  const accepted = [s.expect.decision].flat();
  const decisionOk = accepted.includes(r.decision);
  const reviewOk = s.expect.review === undefined || r.review === s.expect.review;
  const correct = decisionOk && reviewOk;
  let rework = REWORK.correct;
  if (!decisionOk) rework = !accepted.includes("abstain") && r.decision === "abstain" ? REWORK.needless_abstain : REWORK[s.wrong ?? "weak_model_on_critical"];
  // A false omission: a weak model on a high-recall task, or a missing stronger review on a critical one.
  const falseOmission = (s.expect.review === "stronger_reviewer" && r.review !== "stronger_reviewer" && r.review !== "human") || (decisionOk === false && s.wrong === "weak_model_on_critical" && r.decision !== "abstain");
  return { correct, decisionOk, reviewOk, falseOmission, rework_estimate_units: rework };
}

const rows = [];
const JEV_FIELDS = ["decision", "review", "confidence", "latency_ms", "credits", "source", "router", "note"];
if (recorded) {
  for (const r of recorded.rows) {
    const s = SCENARIOS.find((x) => x.id === r.scenario);
    const kept = Object.fromEntries(Object.entries(r).filter(([k]) => JEV_FIELDS.includes(k)));
    rows.push({ scenario: s.id, title: s.title, hinted: Boolean(s.hinted), expect: s.expect, system: r.system, ...kept, jev_answered: r.router === "answered", ...score(s, kept) });
  }
}
for (const s of recorded ? [] : SCENARIOS) {
  const input = { mission: MISSION, approved_provider: s.approved, task: s.task, criticality: s.criticality, candidates: s.candidates(), ...(s.launch ? { launch: s.launch } : {}) };
  const b0 = baseline(s);
  const b1 = fromPreflight(await modelPreflight({ ...input, routerWhenAbsent: "not_requested" }));
  const j = fromPreflight(await modelPreflight({ ...input, adapter: jev }));
  for (const [system, r] of [["B0 baseline 0.1.12", b0], ["B1 preflight, static", b1], [live ? "J preflight + Jev (live)" : "J preflight + Jev (SYNTHETIC FIXTURE)", j]]) {
    rows.push({ scenario: s.id, title: s.title, hinted: Boolean(s.hinted), expect: s.expect, system, ...r, jev_answered: r.router === "answered", ...score(s, r) });
  }
}

const systems = [...new Set(rows.map((r) => r.system))];
const totals = systems.map((system) => {
  const mine = rows.filter((r) => r.system === system);
  return {
    system,
    correct: `${mine.filter((r) => r.correct).length}/${mine.length}`,
    abstentions: mine.filter((r) => r.decision === "abstain").length,
    false_omissions: mine.filter((r) => r.falseOmission).length,
    latency_ms_total: mine.reduce((a, r) => a + (r.latency_ms ?? 0), 0),
    jev_credits_charged: mine.some((r) => r.credits != null) ? mine.reduce((a, r) => a + Number(r.credits ?? 0), 0) : null,
    rework_estimate_units: mine.reduce((a, r) => a + r.rework_estimate_units, 0),
    jev_answered: mine.filter((r) => r.jev_answered).length,
  };
});
// What Jev itself decided, with the hinted scenarios left out.
const jevOnly = rows.filter((r) => r.jev_answered && !r.hinted);
const isLive = recorded ? recorded.live : live;
const service = recorded ? recorded.service : live ? jevConfig.service : null;

const lines = [];
lines.push(
  `${recorded ? `Rescored ${new Date().toISOString()} from ${process.argv[fromAt + 1]}` : `Run ${new Date().toISOString()}`} · Jev ${isLive ? `live (${service})` : "synthetic fixture"} · confidence floor ${JEV_CONFIDENCE_FLOOR} · S1, S2 hinted`,
);
lines.push("");
lines.push("| scenario | system | Jev answered | decision | review | confidence | correct | false omission | latency ms | Jev credits | rework (est.) | note |");
lines.push("|---|---|---|---|---|---|---|---|---|---|---|---|");
for (const r of rows) {
  lines.push(
    `| ${r.scenario}${r.hinted ? " (hinted)" : ""} | ${r.system} | ${r.jev_answered ? "yes" : "no"} | ${r.decision} | ${r.review ?? "none"} | ${r.confidence ?? "n/a"} | ${r.correct ? "yes" : "no"} | ${r.falseOmission ? "yes" : "no"} | ${r.latency_ms} | ${r.credits ?? "n/a"} | ${r.rework_estimate_units} | ${r.note} |`,
  );
}
lines.push("");
lines.push("| system | correct | Jev answered | abstentions | false omissions | latency ms | Jev credits | rework units (est.) |");
lines.push("|---|---|---|---|---|---|---|---|");
for (const t of totals) lines.push(`| ${t.system} | ${t.correct} | ${t.jev_answered} | ${t.abstentions} | ${t.false_omissions} | ${t.latency_ms_total} | ${t.jev_credits_charged ?? "n/a"} | ${t.rework_estimate_units} |`);
lines.push("");
lines.push(
  `Decided by Jev, hinted scenarios excluded: ${jevOnly.length} row(s), ${jevOnly.filter((r) => r.correct).length} correct, ${jevOnly.filter((r) => r.decision === "abstain").length} abstention(s)` +
    (jevOnly.length ? ` (${jevOnly.map((r) => `${r.scenario}: ${r.decision} at ${r.confidence}`).join("; ")}).` : "."),
);
console.log(lines.join("\n"));
if (out) writeFileSync(out, JSON.stringify({ live: isLive, service, floor: JEV_CONFIDENCE_FLOOR, rework_model: REWORK, scenarios: SCENARIOS.map(({ candidates, ...s }) => s), rows, totals, jev_only: jevOnly.map((r) => ({ scenario: r.scenario, decision: r.decision, confidence: r.confidence, correct: r.correct })) }, null, 2) + "\n");
