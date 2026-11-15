#!/usr/bin/env node
// miadi-receptions: prepare a reception, see the ones that wait, and run the subscriber (jgwill/Miadi#1024).

import { readFileSync } from "node:fs";

import { hostActors } from "./actors";
import { eventOf, matches } from "./match";
import { parseReception } from "./record";
import { ReceptionStore, receptionsDir } from "./store";
import { drain, subscriberInbox } from "./subscriber";

const USAGE = `miadi-receptions <command>

  add <file.json>             keep a reception a person prepared
  list                        the receptions, with their state
  show <id>                   one reception, whole
  check <id> <event.json>     say whether an event is the one a reception expects; nothing is done
  withdraw <id> [--by <name>] a reception that should no longer act
  ledger [--last <n>]         what the receptions did
  run [--watch] [--every <s>] take the events in the inbox once, or every <s> seconds (default 10)

Folders: MIADI_RECEPTIONS_DIR (default /srv/miadi/factory/receptions), and the inbox
MIADI_EVENTS_DIR/inbox/MIADI_RECEPTIONS_SUBSCRIBER (default /srv/miadi/events/inbox/receptions).
`;

const out = (line: string): void => {
  process.stdout.write(`${line}\n`);
};
const fail = (line: string): never => {
  process.stderr.write(`${line}\n`);
  process.exit(1);
};
const option = (args: string[], name: string): string | undefined => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const readJson = (file: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    return fail(`${file}: ${error instanceof Error ? error.message : String(error)}`);
  }
};

async function main(): Promise<void> {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === "help" || command === "--help") return out(USAGE);
  const store = new ReceptionStore(receptionsDir());

  if (command === "add") {
    if (!args[0]) fail("add takes the file of a reception");
    const parsed = parseReception(readJson(args[0]));
    if ("error" in parsed) return fail(`refused: ${parsed.error}`);
    try {
      store.add(parsed.reception);
    } catch (error) {
      return fail(`refused: ${error instanceof Error ? error.message : String(error)}`);
    }
    return out(`kept ${parsed.reception.id}: waits for ${parsed.reception.expects.event}, may ${parsed.reception.may.join(" and ")}`);
  }

  if (command === "list") {
    const all = store.list();
    if (all.length === 0) return out("no reception is prepared");
    for (const r of all) out(`${r.state.padEnd(9)} ${r.id}  ${r.expects.event}  may ${r.may.join("+")}  "${r.title}"  by ${r.prepared_by.name}`);
    return;
  }

  if (command === "show") {
    const r = store.get(args[0] ?? "");
    return r ? out(JSON.stringify(r, null, 2)) : fail(`no reception named ${args[0] ?? ""}`);
  }

  if (command === "check") {
    const r = store.get(args[0] ?? "");
    if (!r) return fail(`no reception named ${args[0] ?? ""}`);
    if (!args[1]) fail("check takes a reception's id and the file of an event");
    const raw = readJson(args[1]) as { envelope?: unknown } | null;
    // A ledger line holds the event under `envelope`; an inbox file is the event itself.
    const event = eventOf(raw && typeof raw === "object" && "envelope" in raw ? raw.envelope : raw);
    if (!event) return fail("that file is not an event");
    return out(matches(r, event) ? `yes: ${r.id} expects this ${event.canonical_event}` : `no: ${r.id} ${r.state === "waiting" ? "does not expect this event" : `is ${r.state}`}`);
  }

  if (command === "withdraw") {
    const r = store.get(args[0] ?? "");
    if (!r) return fail(`no reception named ${args[0] ?? ""}`);
    r.state = "withdrawn";
    r.withdrawn = { at: new Date().toISOString(), by: option(args, "--by") ?? process.env.USER ?? "unknown" };
    store.save(r);
    return out(`withdrawn ${r.id}`);
  }

  if (command === "ledger") {
    const last = Number(option(args, "--last")) || 20;
    for (const l of store.history().slice(-last)) out(JSON.stringify(l));
    return;
  }

  if (command === "run") {
    const inbox = subscriberInbox();
    const actors = hostActors();
    const log = (line: string) => out(`${new Date().toISOString()} ${line}`);
    if (!args.includes("--watch")) {
      const r = await drain({ inbox, store, actors, log });
      return out(`taken ${r.taken}, acted ${r.acted}, unmatched ${r.unmatched}, to try again ${r.waiting}, rejected ${r.rejected}`);
    }
    const every = Math.max(2, Number(option(args, "--every")) || 10) * 1000;
    let stop = false;
    for (const signal of ["SIGTERM", "SIGINT"] as const) process.on(signal, () => (stop = true));
    log(`receptions: taking events from ${inbox}, ${store.list().filter((r) => r.state === "waiting").length} waiting in ${store.dir}`);
    while (!stop) {
      try {
        await drain({ inbox, store, actors, log });
      } catch (error) {
        log(`receptions: a drain failed, the next one runs in ${every / 1000} s (${error instanceof Error ? error.message : String(error)})`);
      }
      for (let waited = 0; waited < every && !stop; waited += 250) await new Promise<void>((resolve) => setTimeout(resolve, 250));
    }
    return;
  }

  fail(USAGE);
}

main().catch((error) => fail(error instanceof Error ? error.message : String(error)));
