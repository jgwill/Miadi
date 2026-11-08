#!/usr/bin/env node
// milestone_scope.mjs — step A9 of episode 549's milestone chain, beside C12: ask Jev
// whether each recent chronicle episode is about the milestone's subject, and print the
// episodes it keeps, one directory name per line, for `miaco memory resolve --within`.
// C12 finds episodes by the names a description writes (issues, packages, UUIDs); a
// description in plain words names none, and this finds them by what it says.
//
//   node milestone_scope.mjs [--exclude <episode dir>] [--questions <file>] [--model <id>] [--dry]
//   MILESTONE_TITLE and MILESTONE_DESCRIPTION carry the milestone's own words.
//
// The pattern is level 9 of miadisabelle/ten-levels-of-jev: code chooses the states (the
// `recent` newest episodes, each reduced to its title and goal), the same question goes to
// each in its own call, a few in flight at a time, and only the answers come back.
// The decider is lane-check's, as in milestone_routing.mjs.
//
// Exit codes: 0 scoped (possibly nothing kept), 3 no key, 4 no decider, 5 no chronicle,
// 6 every call failed. Ref: jgwill/Miadi#239
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { load as loadYaml } from "js-yaml";

const HERE = dirname(fileURLToPath(import.meta.url));
const LANE_CHECK = process.env.LANE_CHECK_DIR || "/workspace/repos/jgwill/smcraft/examples/decision-gate/lane-check";
const EPISODE_DIR = /^\d{4}-\d{2}-\d{2}-episode-\d+-/;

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
  process.stderr.write(`skipped: ${why}\n`);
  process.exit(code);
}

// Pure: the newest episodes, each as the state Jev reads. An unreadable manifest is left out.
export function recentEpisodes(root, recent, exclude) {
  return readdirSync(root)
    .filter((name) => EPISODE_DIR.test(name) && name !== exclude)
    .sort()
    .reverse()
    .slice(0, recent)
    .map((path) => {
      try {
        const m = loadYaml(readFileSync(join(root, path, "episode.yaml"), "utf8")) ?? {};
        return { path, title: String(m.title ?? ""), goal: String(m.goal ?? "").slice(0, 1200) };
      } catch {
        return null;
      }
    })
    .filter((e) => e && (e.title || e.goal));
}

// Run `fn` over `items` with at most `limit` in flight (ten-levels-of-jev level09/ask-files.ts).
async function parallel(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const root = process.env.MIADI_CHRONICLE_ROOT;
  if (!root || !existsSync(root)) skip(5, `no chronicle at MIADI_CHRONICLE_ROOT (${root ?? "unset"})`);
  const Q = JSON.parse(readFileSync(flags.questions || join(HERE, "milestone-scope-questions.json"), "utf8"));
  const model = flags.model || Q.model;

  const deciderPath = join(LANE_CHECK, "lib", "decider.mjs");
  if (!existsSync(deciderPath)) skip(4, `no decider at ${deciderPath} (set LANE_CHECK_DIR)`);
  const { buildRequest, decideJev, decideDry, readAnswer, resolveProvider } = await import(pathToFileURL(deciderPath).href);
  if (!flags.dry && !resolveProvider()) skip(3, "no JEV_AI_API_KEY in the environment or in ~/.env");

  const milestone = {
    title: process.env.MILESTONE_TITLE || "",
    description: (process.env.MILESTONE_DESCRIPTION || "").slice(0, 4000),
  };
  const episodes = recentEpisodes(root, Q.policy.recent, flags.exclude);
  let failures = 0;
  const answered = await parallel(episodes, 8, async (episode) => {
    try {
      const request = buildRequest({ milestone, episode }, Q.questions, model);
      const r = flags.dry ? await decideDry(request) : await decideJev(request);
      return { path: episode.path, p: readAnswer(r.answers?.about_subject).p };
    } catch {
      failures += 1;
      return { path: episode.path, p: null };
    }
  });
  if (episodes.length > 0 && failures === episodes.length) skip(6, `every call failed (${failures})`);

  const kept = answered
    .filter((a) => a.p != null && a.p >= Q.policy.keep_at)
    .sort((a, b) => b.p - a.p || b.path.localeCompare(a.path))
    .slice(0, Q.policy.max);
  for (const a of kept) process.stdout.write(`${a.path}\n`);
  const best = answered.filter((a) => a.p != null).sort((a, b) => b.p - a.p).slice(0, 3)
    .map((a) => `${a.path.replace(/^\d{4}-\d{2}-\d{2}-episode-(\d+)-.*$/, "ep$1")} ${a.p.toFixed(2)}`).join(", ");
  process.stderr.write(`kept ${kept.length} of ${episodes.length} episodes at about_subject >= ${Q.policy.keep_at}; best: ${best || "none"} (${flags.dry ? "dry" : model}, questions ${Q.version}${failures ? `, ${failures} calls failed` : ""})\n`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
