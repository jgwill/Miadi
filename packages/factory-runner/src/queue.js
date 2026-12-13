// The factory queue: <factoryDir>/queue/*.md, one <input> block per file, written by a part of
// the factory (the connector's approval door, Miadi's review doors). Each run delivers what it
// can and moves the file:
//
//   queue/delivered/  every block in it was sent
//   queue/malformed/  no <input> block
//   queue/stale/      held longer than staleAfterHours
//   queue/refused/    a connector brief whose provider it may not launch (jgwill/Miadi#926), with
//                     <name>.why beside it; retrying would refuse it again
//
// A file that cannot be delivered yet (no such seat, the agent busy) stays, and
// queue/status.json keeps when it was first held, how often, and why. Each move is one line
// on the log, kept even when quiet. The connector reads these folders to report a run's state.

import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { parseBlocks } from "./brief.js";
import { deliverFile, handoffLine, sendGate } from "./deliver.js";
import { tmux } from "./tmux.js";

function readStatus(dir) {
  try {
    return JSON.parse(readFileSync(join(dir, "status.json"), "utf8"));
  } catch {
    return {};
  }
}

function moveAside(dir, name, folder) {
  mkdirSync(join(dir, folder), { recursive: true });
  renameSync(join(dir, name), join(dir, folder, name));
}

export async function deliverQueue({ cfg, dir = cfg.queueDir, gate = sendGate, line = handoffLine, dry = false, now = Date.now(), log = console.log, t = tmux, doorFor }) {
  if (!existsSync(dir)) return [];
  const staleMs = cfg.staleAfterHours * 60 * 60 * 1000;
  const status = readStatus(dir);
  const results = [];
  for (const name of readdirSync(dir).filter((n) => n.endsWith(".md")).sort()) {
    const file = join(dir, name);
    if (parseBlocks(readFileSync(file, "utf8")).length === 0) {
      if (!dry) moveAside(dir, name, "malformed");
      log(`QUEUE malformed · ${name} · no <input> block${dry ? "" : ", moved to malformed/"}`);
      results.push({ file: name, sent: false, why: "no <input> block" });
      continue;
    }
    const sent = (await deliverFile({ file, cfg, gate, line, dry, t, ...(doorFor ? { doorFor } : {}) })).map((r) => ({ file: name, ...r }));
    results.push(...sent);
    if (dry) {
      for (const r of sent) log(`QUEUE dry · ${name} → ${r.to ?? "?"} · ${r.why}`);
      continue;
    }
    if (sent.length && sent.every((r) => r.sent)) {
      moveAside(dir, name, "delivered");
      delete status[name];
      log(`QUEUE sent · ${name} → ${sent.map((r) => `${r.account ? `${r.account}:` : ""}${r.to} ${r.pane ?? ""} ${r.session_id ?? ""}`.trim()).join(", ")}`);
      continue;
    }
    const why = sent.filter((r) => !r.sent).map((r) => r.why).join("; ") || "no block with status send or ready left to deliver";
    if (sent.some((r) => r.refused)) {
      moveAside(dir, name, "refused");
      writeFileSync(join(dir, "refused", `${name}.why`), `${why}\n`);
      delete status[name];
      log(`QUEUE refused · ${name} · ${why}; moved to refused/`);
      continue;
    }
    const held = status[name] ?? { first_held: new Date(now).toISOString(), attempts: 0 };
    held.attempts += 1;
    held.last_try = new Date(now).toISOString();
    held.last_why = why;
    status[name] = held;
    if (held.attempts === 1) log(`QUEUE held · ${name} · ${why}`);
    if (now - Date.parse(held.first_held) > staleMs) {
      moveAside(dir, name, "stale");
      delete status[name];
      log(`QUEUE stale · ${name} · held since ${held.first_held} (${held.attempts} tries): ${why}; moved to stale/`);
    }
  }
  if (!dry) writeFileSync(join(dir, "status.json"), `${JSON.stringify(status, null, 2)}\n`);
  return results;
}
