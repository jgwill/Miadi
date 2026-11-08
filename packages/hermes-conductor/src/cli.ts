#!/usr/bin/env node
// CLI for @miadi/hermes-conductor.
//
// Usage:
//   hermes-conductor status   — print board state from a snapshot file
//   hermes-conductor mux      — emit a tmux script for the current board layout
//   hermes-conductor events   — tail terminal events (JSONL) from a session dir
//   hermes-conductor help     — show this help
//
// Environment variables:
//   MIADI_CONDUCTOR_SESSION_ROOT — sessiondata root (preferred; default: /src/_sessiondata)
//   CONDUCTOR_SESSION_ROOT       — legacy alias, still honored for backward compatibility
//   MIADI_SESSIONDATA_ROOT       — shared ecosystem override (hooks-core / plan-insight), honored after the conductor vars
//   CONDUCTOR_SESSION_ID         — session id (default: conductor-default)
//   CONDUCTOR_LOG_DIR            — directory for per-pane event logs

import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { resolveSessionRoot } from "./env";
import { tmuxScript } from "./mux";
import { installSkills } from "./skills";
import type { MultiplexerLayout } from "./types";

const SESSION_ROOT = resolveSessionRoot();
const SESSION_ID = process.env["CONDUCTOR_SESSION_ID"] ?? "conductor-default";
const LOG_DIR = process.env["CONDUCTOR_LOG_DIR"] ?? join(SESSION_ROOT, SESSION_ID);

function help(): void {
  const lines = [
    "hermes-conductor — multi-agent board coordinator CLI",
    "",
    "Commands:",
    "  status          Print current board state snapshot",
    "  events          List terminal event files in the session directory",
    "  mux             Emit a tmux setup script (pipe to bash)",
    "  install-skills  Install skills that teach an agent to use this package (--dir, --dry-run, --force)",
    "  help            Show this help",
    "",
    "Environment:",
    `  MIADI_CONDUCTOR_SESSION_ROOT  (${SESSION_ROOT})  [legacy: CONDUCTOR_SESSION_ROOT]`,
    `  CONDUCTOR_SESSION_ID    (${SESSION_ID})`,
    `  CONDUCTOR_LOG_DIR       (${LOG_DIR})`,
    "",
    "Examples:",
    "  hermes-conductor status",
    "  hermes-conductor mux --session my-board | bash",
    "  hermes-conductor events"
  ];
  process.stdout.write(lines.join("\n") + "\n");
}

function status(): void {
  const snapshotPath = join(LOG_DIR, "_conductor_snapshot.json");
  if (!existsSync(snapshotPath)) {
    process.stderr.write(`No snapshot found at ${snapshotPath}\n`);
    process.exit(1);
  }
  const raw = readFileSync(snapshotPath, "utf8");
  process.stdout.write(raw + "\n");
}

function events(): void {
  if (!existsSync(LOG_DIR)) {
    process.stderr.write(`Session directory not found: ${LOG_DIR}\n`);
    process.exit(1);
  }
  const files = readdirSync(LOG_DIR)
    .filter((f) => f.startsWith("_conductor_") && f.endsWith(".jsonl"))
    .map((f) => {
      const full = join(LOG_DIR, f);
      const s = statSync(full);
      return { file: f, size: s.size, mtime: s.mtime.toISOString() };
    });

  if (files.length === 0) {
    process.stdout.write("No conductor event files found in " + LOG_DIR + "\n");
    return;
  }

  for (const { file, size, mtime } of files) {
    process.stdout.write(`${file}  ${size} bytes  ${mtime}\n`);
  }
}

function mux(): void {
  const sessionFlagIdx = process.argv.indexOf("--session");
  const sessionName = sessionFlagIdx >= 0
    ? (process.argv[sessionFlagIdx + 1] ?? SESSION_ID)
    : SESSION_ID;
  const layout: MultiplexerLayout = {
    sessionName,
    panes: [
      { paneId: "board-summary", label: "Board", filter: { channel: "board" }, priority: 0 },
      { paneId: "agent-events", label: "Agents", filter: { channel: "agent" }, priority: 1 },
      { paneId: "file-events", label: "Files", filter: { channel: "file" }, priority: 2 }
    ]
  };
  process.stdout.write(tmuxScript(layout, LOG_DIR) + "\n");
}

function installSkillsCmd(): void {
  const dirIdx = process.argv.indexOf("--dir");
  const targetDir = dirIdx >= 0 ? process.argv[dirIdx + 1] : undefined;
  const dryRun = process.argv.includes("--dry-run");
  const force = process.argv.includes("--force");
  const results = installSkills({ targetDir, dryRun, force });
  if (results.length === 0) {
    process.stdout.write("No bundled skills to install.\n");
    return;
  }
  const verb = dryRun ? "Would install" : "Installed";
  for (const s of results) {
    if (s.status === "skipped") {
      // An agent may have evolved this skill against the real API; that copy is
      // likely more accurate than the bundled seed. Never clobber it silently.
      process.stdout.write(`Kept existing skill '${s.name}' at ${s.target} (--force to overwrite)\n`);
      continue;
    }
    process.stdout.write(`${verb} skill '${s.name}' -> ${s.target}\n`);
  }
}

const cmd = process.argv[2] ?? "help";

switch (cmd) {
  case "status":
    status();
    break;
  case "events":
    events();
    break;
  case "mux":
    mux();
    break;
  case "install-skills":
    installSkillsCmd();
    break;
  default:
    help();
}
