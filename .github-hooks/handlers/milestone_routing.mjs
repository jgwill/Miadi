#!/usr/bin/env node
// milestone_routing.mjs — step C3b of episode 549's milestone chain: ask Jev who can
// settle each inferred or open item of a PDE's memory resolution, and whether each
// inference is about the milestone's subject. Writes memory-routing.json beside
// memory-resolution.json and prints one line of counts.
//
//   node milestone_routing.mjs --resolution <memory-resolution.json> [--out <file>]
//        [--questions <file>] [--model <id>] [--dry]
//   MILESTONE_TITLE and MILESTONE_DESCRIPTION carry the milestone's own words.
//
// The decider is lane-check's (jgwill/smcraft examples/decision-gate/lane-check),
// imported by path through LANE_CHECK_DIR, as the kit's proposal scorer does, until it
// is published as a package. Its key is read from the environment or one literal line
// of ~/.env and is never printed.
//
// Bands, per item, D1 first: needs_owner at or above owner_at sends the item to the
// author whatever its number. Otherwise who_settles at or above act_at names the band
// (author, circle, agent); below it the item is uncertain. An inference is kept as an
// answer only when on_subject is at or above on_subject_at; otherwise it enters as open.
//
// Exit codes: 0 routed, 3 no key, 4 no decider, 5 no resolution, 6 every call failed.
// Ref: jgwill/Miadi#770
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const LANE_CHECK = process.env.LANE_CHECK_DIR || "/workspace/repos/jgwill/smcraft/examples/decision-gate/lane-check";

function parseArgs(argv) {
  const flags = {};
  for (let i = 0; i < argv.length; i += 1) {
    const t = argv[i];
    if (!t.startsWith("--")) continue;
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) flags[t.slice(2)] = true;
    else { flags[t.slice(2)] = next; i += 1; }
  }
  return flags;
}

function skip(code, why) {
  process.stdout.write(`skipped: ${why}\n`);
  process.exit(code);
}

// Pure: the band and the rule applied, from the answers read with readAnswer.
function bandOf(answers, policy) {
  const owner = answers.needs_owner;
  const who = answers.who_settles;
  if (owner?.p != null && owner.p >= policy.owner_at) {
    return { band: "author", rule: `D1: needs_owner ${owner.p.toFixed(2)} at or above ${policy.owner_at}, never settled by the number` };
  }
  if (who?.p != null && who.p >= policy.act_at && ["author", "circle", "agent"].includes(who.value)) {
    return { band: who.value, rule: `who_settles ${who.value} ${who.p.toFixed(2)} at or above ${policy.act_at}` };
  }
  return { band: "uncertain", rule: who?.p != null ? `who_settles ${who.value} ${who.p.toFixed(2)} below ${policy.act_at}` : "who_settles not answered" };
}

function inferenceOf(item, answers, policy) {
  if (item.status !== "inferred") return null;
  const on = answers.on_subject;
  const kept = on?.p != null && on.p >= policy.on_subject_at;
  return { kept, on_subject_p: on?.p ?? null, rule: kept ? `on_subject ${on.p.toFixed(2)} at or above ${policy.on_subject_at}: given to the circle as an inference` : `on_subject ${on?.p != null ? on.p.toFixed(2) : "unanswered"} below ${policy.on_subject_at}: enters as open, not as an answer` };
}

function countsOf(items) {
  const c = { author: 0, circle: 0, agent: 0, uncertain: 0, unrouted: 0, answered: 0, inferences_kept: 0, inferences_dropped: 0 };
  for (const it of items) {
    c[it.band] = (c[it.band] ?? 0) + 1;
    if (it.inference) c[it.inference.kept ? "inferences_kept" : "inferences_dropped"] += 1;
  }
  return c;
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const resPath = flags.resolution;
  if (!resPath || !existsSync(resPath)) skip(5, `no memory resolution at ${resPath ?? "(none given)"}`);
  const qPath = flags.questions || join(HERE, "milestone-routing-questions.json");
  const Q = JSON.parse(readFileSync(qPath, "utf8"));
  const model = flags.model || Q.model;

  const deciderPath = join(LANE_CHECK, "lib", "decider.mjs");
  if (!existsSync(deciderPath)) skip(4, `no decider at ${deciderPath} (set LANE_CHECK_DIR)`);
  const { buildRequest, decideJev, decideDry, readAnswer, resolveProvider } = await import(pathToFileURL(deciderPath).href);
  if (!flags.dry && !resolveProvider()) skip(3, "no JEV_AI_API_KEY in the environment or in ~/.env");

  const res = JSON.parse(readFileSync(resPath, "utf8"));
  const milestone = {
    title: process.env.MILESTONE_TITLE || "",
    description: (process.env.MILESTONE_DESCRIPTION || "").slice(0, 4000),
  };
  const items = [];
  let failures = 0;
  let asked = 0;
  for (const it of res.items ?? []) {
    const base = { ref: it.ref, section: it.section, status: it.status, text: (it.text ?? "").slice(0, 240) };
    if (it.status === "answered") { items.push({ ...base, band: "answered", rule: "answered by memory: not routed" }); continue; }
    const state = {
      milestone,
      item: {
        ref: it.ref, section: it.section, text: it.text, status: it.status, answer: it.answer ?? null,
        sources: (it.sources ?? []).map((s) => ({ kind: s.wheel_kind, speaker: s.speaker_name, excerpt: (s.excerpt ?? "").slice(0, 400) })),
      },
    };
    const questions = { ...Q.questions, ...(it.status === "inferred" ? Q.inferred_questions : {}) };
    asked += 1;
    try {
      const r = flags.dry ? await decideDry(buildRequest(state, questions, model)) : await decideJev(buildRequest(state, questions, model));
      const answers = Object.fromEntries(Object.entries(r.answers ?? {}).map(([k, a]) => [k, readAnswer(a)]));
      const pick = (a) => (a ? { answer: a.value, p: a.p } : null);
      items.push({
        ...base,
        answers: Object.fromEntries(Object.entries(answers).map(([k, a]) => [k, pick(a)])),
        ...bandOf(answers, Q.policy),
        inference: inferenceOf(it, answers, Q.policy),
      });
    } catch (err) {
      failures += 1;
      items.push({ ...base, band: "unrouted", rule: `decider failed: ${String(err?.message ?? err).slice(0, 200)}` });
    }
  }
  if (asked > 0 && failures === asked) skip(6, `every call failed (${failures}); last: ${items.at(-1)?.rule}`);

  const record = {
    pde: res.pde ?? res.root_pde_id ?? null,
    model: flags.dry ? "dry" : model,
    questions_version: Q.version,
    policy: { act_at: Q.policy.act_at, owner_at: Q.policy.owner_at, on_subject_at: Q.policy.on_subject_at },
    rule: Q.rule,
    routed_at: new Date().toISOString(),
    counts: countsOf(items),
    items,
  };
  const out = flags.out || join(dirname(resPath), "memory-routing.json");
  writeFileSync(out, JSON.stringify(record, null, 2) + "\n");
  const c = record.counts;
  process.stdout.write(`author=${c.author} circle=${c.circle} agent=${c.agent} uncertain=${c.uncertain} unrouted=${c.unrouted} answered=${c.answered} inferences_kept=${c.inferences_kept} inferences_dropped=${c.inferences_dropped} (${record.model}, questions ${Q.version})\n`);
}

await main();
