#!/usr/bin/env node
// The factory mailbox as an event producer (jgwill/Miadi#1024).
//
// A service, not an agent. It runs watch_mail.py --json, which reads the mailbox read-only, and hands each
// arrival to the event gateway: the arrival is normalized into `mail.received` (@miadi/hooks-core), recorded
// once in the ledger, then handed to the inbox of each subscriber (@miadi/hooks-gateway). The body of a
// message never passes through here.
//
// It keeps the UID of the last message it handed over, so a restart resumes after it and nothing that
// arrived in between is missed. A message handed over twice is one fact in the ledger.
//
//   MIADI_EVENTS_DIR               the gateway's folders (default /srv/miadi/events)
//   MIADI_MAIL_EVENTS_SUBSCRIBERS  who takes mail.received, comma-separated (default receptions)
//   MIADI_MAIL_EVENTS_EVERY        seconds between two reads of the mailbox (default 30)
//   MIADI_ENV_FILE                 the env file that holds the mailbox login (default the repository's .env)
//
//   mail_events.mjs [--since-uid N]   N replaces the kept UID, to hand over older messages again
//
// Installed as a systemd user service: scripts/ops/etc/miadi-mail-events.user.service.

import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { MAIL_RECEIVED_EVENT, MAIL_SERVICE, normalizeMailEvent } = require("@miadi/hooks-core");
const { JsonlLedger, inboxPublisher, receiveEnvelope } = require("@miadi/hooks-gateway");

const here = dirname(fileURLToPath(import.meta.url));
const eventsDir = process.env.MIADI_EVENTS_DIR || "/srv/miadi/events";
const every = Math.max(10, Number(process.env.MIADI_MAIL_EVENTS_EVERY) || 30);
const subscribers = (process.env.MIADI_MAIL_EVENTS_SUBSCRIBERS ?? "receptions").split(",").map((s) => s.trim()).filter(Boolean);
const stateDir = join(eventsDir, "producers", MAIL_SERVICE);
const stateFile = join(stateDir, "state.json");

const log = (line) => console.log(`${new Date().toISOString()} ${line}`);

function keptUid() {
  try {
    const uid = JSON.parse(readFileSync(stateFile, "utf8")).last_uid;
    return Number.isSafeInteger(uid) && uid >= 0 ? uid : null;
  } catch {
    return null;
  }
}

function keepUid(uid) {
  mkdirSync(stateDir, { recursive: true, mode: 0o750 });
  const tmp = `${stateFile}.${process.pid}.tmp`;
  writeFileSync(tmp, `${JSON.stringify({ last_uid: uid, at: new Date().toISOString() })}\n`, { mode: 0o640 });
  renameSync(tmp, stateFile);
}

const flag = process.argv.indexOf("--since-uid");
const asked = flag > 0 ? Number(process.argv[flag + 1]) : null;
if (flag > 0 && !(Number.isSafeInteger(asked) && asked >= 0)) {
  console.error("--since-uid takes the UID to start after");
  process.exit(2);
}
let last = asked ?? keptUid();

const ledger = new JsonlLedger(join(eventsDir, "ledger"));
const publishers = [inboxPublisher(join(eventsDir, "inbox"), subscribers.map((name) => ({ name, events: [MAIL_RECEIVED_EVENT] })))];

const args = ["-I", "-u", join(here, "watch_mail.py"), "--json", "--self-inbox", "--every", String(every)];
if (last !== null) args.push("--since-uid", String(last));
const watcher = spawn("/usr/bin/python3", args, { stdio: ["ignore", "pipe", "inherit"] });
log(`mail events: watching, ${last === null ? "from the newest message" : `after UID ${last}`}, for ${subscribers.join(", ") || "no subscriber"}`);

let stopping = false;
for (const signal of ["SIGTERM", "SIGINT"]) {
  process.on(signal, () => {
    stopping = true;
    watcher.kill("SIGTERM");
  });
}
watcher.on("exit", (code, signal) => {
  // A watcher that ended by itself is a failure: the service manager starts the pair again.
  if (!stopping) log(`mail events: the watcher ended (${signal ?? code})`);
  process.exitCode = stopping ? 0 : 1;
});

for await (const line of createInterface({ input: watcher.stdout })) {
  let native;
  try {
    native = JSON.parse(line);
  } catch {
    log("mail events: a line that is not JSON was skipped");
    continue;
  }
  if (native.event === "mail.watch.armed") {
    if (last === null && Number.isSafeInteger(native.after_uid)) keepUid((last = native.after_uid));
    log(`mail events: armed after UID ${native.after_uid}`);
    continue;
  }
  if (native.event === "mail.watch.error") {
    log(`mail events: a read of the mailbox failed, the watch goes on (${String(native.error).slice(0, 200)})`);
    continue;
  }
  const normalized = normalizeMailEvent(native, { received_at: new Date().toISOString(), captured_by: "miadi-mail-events" });
  if ("error" in normalized) {
    log(`mail events: UID ${native.uid} refused: ${normalized.error}`);
  } else {
    // Recorded before the UID is kept: a crash here hands the message over again, and the ledger knows it.
    const received = await receiveEnvelope(normalized.envelope, { ledger, publishers });
    if ("problems" in received) log(`mail events: UID ${native.uid} refused by the ledger: ${received.problems.join("; ")}`);
    else log(`mail.received UID ${native.uid} ${received.receipt.status} key ${received.receipt.idempotency_key.slice(0, 12)} attempts ${received.receipt.attempts}`);
  }
  if (Number.isSafeInteger(native.uid)) keepUid((last = native.uid));
}
