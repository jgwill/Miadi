#!/usr/bin/env node
// miadi-build-record.mjs — append one line per `next build` to builds.jsonl.
//
// Before this, a build's duration was rebuilt from transcripts and from the
// trace of whichever build happened to be on disk (jgwill/Miadi#1178). Now
// miadi-refresh.sh and miadi-lane-build.sh call this after every build, passed
// or failed, and the next comparison reads one file.
//
//   node miadi-build-record.mjs --kind refresh|lane --project <dir> --dist <dir>
//        --start <epoch s> --end <epoch s> --exit <code>
//        [--lock-wait <s>] [--target <dir>]
//
// The file: MIADI_BUILDS_LOG when set, else miadi-delivery/builds.jsonl under
// XDG_STATE_HOME (~/.local/state).
//
// compile_minutes is Turbopack's own span (run-turbopack in <dist>/trace-build).
// It is null when the build left no trace of its own, which is what a failed
// build does.

import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { homedir, hostname, userInfo } from "node:os";
import { dirname, isAbsolute, join } from "node:path";

const args = {};
for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].replace(/^--/, "")] = process.argv[i + 1];

const project = args.project ?? process.cwd();
const distDir = args.dist ?? ".next";
const start = Number(args.start);
const end = Number(args.end);
if (!Number.isFinite(start) || !Number.isFinite(end)) {
  console.error("miadi-build-record: --start and --end are epoch seconds");
  process.exit(2);
}

const minutes = (microseconds) => Math.round((microseconds / 60e6) * 100) / 100;

function spans() {
  const file = join(isAbsolute(distDir) ? distDir : join(project, distDir), "trace-build");
  const found = {};
  if (!existsSync(file)) return found;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    let events;
    try {
      events = JSON.parse(line);
    } catch {
      continue;
    }
    for (const e of Array.isArray(events) ? events : []) {
      // A trace older than this build belongs to an earlier one.
      if (typeof e.startTime === "number" && e.startTime < (start - 5) * 1000) continue;
      if (e.name === "run-turbopack" || e.name === "next-build") found[e.name] = e.duration;
    }
  }
  return found;
}

function git(...argv) {
  try {
    return execFileSync("git", ["-C", project, ...argv], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

const found = spans();
const tracked = git("status", "--porcelain", "--untracked-files=no");
const record = {
  start: new Date(start * 1000).toISOString(),
  end: new Date(end * 1000).toISOString(),
  compile_minutes: found["run-turbopack"] === undefined ? null : minutes(found["run-turbopack"]),
  next_build_minutes: found["next-build"] === undefined ? null : minutes(found["next-build"]),
  wall_minutes: Math.round(((end - start) / 60) * 100) / 100,
  dist_dir: distDir,
  commit: git("rev-parse", "HEAD"),
  tracked_changes: tracked === null ? null : tracked.length > 0,
  project_dir: project,
  ...(args.target ? { target_dir: args.target } : {}),
  kind: args.kind ?? "unknown",
  exit: Number(args.exit ?? 0),
  lock_wait_seconds: Number(args["lock-wait"] ?? 0),
  user: userInfo().username,
  host: hostname(),
};

const log =
  process.env.MIADI_BUILDS_LOG ||
  join(process.env.XDG_STATE_HOME || join(homedir(), ".local", "state"), "miadi-delivery", "builds.jsonl");
mkdirSync(dirname(log), { recursive: true });
appendFileSync(log, JSON.stringify(record) + "\n");
console.log("✓ Build recorded in " + log + ": compile " + (record.compile_minutes ?? "unknown") + " min, exit " + record.exit);
