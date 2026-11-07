#!/usr/bin/env node
// miadi-factory-runner — deliver the Miadi factory queue to agent sessions.
//
//   miadi-factory-runner deliver [--dry]        one pass over the queue (what the systemd timer runs)
//   miadi-factory-runner watch [--interval 300] a pass every <interval> seconds (Termux, no systemd)
//   miadi-factory-runner config                 the settings in use and where each came from
//   miadi-factory-runner --version

import { readFileSync } from "node:fs";

import { configPath, deliverQueue, loadConfig, wakeIdleSteers } from "../src/index.js";

const pkg = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const stamp = () => new Date().toISOString().slice(0, 19).replace("T", " ");
const log = (line) => console.log(`${stamp()} ${line}`);

function flag(argv, name, fallback) {
  const i = argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = argv[i + 1];
  return v === undefined || v.startsWith("--") ? true : v;
}

async function pass(dry) {
  const cfg = loadConfig();
  const delivered = await deliverQueue({ cfg, dry, log });
  await wakeIdleSteers({ cfg, dry, log });
  return delivered;
}

async function main(argv) {
  const [command, ...rest] = argv;
  if (command === "--version" || command === "-v") return console.log(pkg.version);
  if (command === "config") {
    const file = configPath();
    const cfg = loadConfig();
    console.log(JSON.stringify({ version: pkg.version, config_file: file, ...cfg }, null, 2));
    return;
  }
  if (command === "deliver") {
    await pass(Boolean(flag(rest, "dry", false)));
    return;
  }
  // The connector asks for this when a correction reaches a seat that cannot start a turn itself. The timer is the net.
  if (command === "wake") {
    await wakeIdleSteers({ cfg: loadConfig(), log });
    return;
  }
  if (command === "watch") {
    const interval = Number(flag(rest, "interval", 300));
    if (!Number.isFinite(interval) || interval < 10) throw new Error("--interval is seconds, 10 or more");
    log(`watching ${loadConfig().queueDir} every ${interval}s (miadi-factory-runner ${pkg.version})`);
    for (;;) {
      try {
        await pass(false);
      } catch (error) {
        log(`pass failed: ${error.message}`);
      }
      await new Promise((r) => setTimeout(r, interval * 1000));
    }
  }
  console.log(`miadi-factory-runner ${pkg.version}

  deliver [--dry]          one pass over the queue: open or reach a session for each brief
  wake                     only this: give an idle seat with a correction waiting its prompt
  watch [--interval 300]   a pass every <interval> seconds, for hosts without systemd (Termux)
  config                   the settings in use and where each came from

Settings: ${configPath()} (see the README of @miadi/factory-runner).`);
  if (command && command !== "help" && command !== "--help") process.exitCode = 2;
}

main(process.argv.slice(2)).catch((error) => {
  console.error(`miadi-factory-runner: ${error.message}`);
  process.exit(1);
});
