#!/usr/bin/env node
// miadi-platform-events — what a composer's or a mentor's platform runs to reach another platform.
//
//   deliver  --episode <n|miadi-chronicle://n> --purpose "<words>" --composition <slug>
//            [--title …] [--label …] [--composer …] [--person …] [--words-file <file>]
//            --file <path>[:role] [--file …] [--agent <name>] [--dry-run] [--print]
//   send     <event.json> [--dry-run]          one mentorship event to the mentorship webhook
//   resend   <events.jsonl> [--dry-run]        every event a mentor seat kept; duplicates are answered as such
//
// Environment (read here, never printed):
//   MIADI_COMPOSITION_DIR              where this agent's compositions live; relative --file paths are read in <it>/<slug>
//   MIADI_COMPOSITION_DELIVERY_URL     the receiving platform's /api/deliveries/compositions
//   MIADI_COMPOSITION_DELIVERY_TOKEN   its bearer token
//   MIADI_MENTORSHIP_WEBHOOK_URL       the receiving platform's /api/mentorship/events (send, resend)
//   MIADI_MENTORSHIP_WEBHOOK_TOKEN     its bearer token
//
// Exit: 0 delivered (accepted or duplicate) · 2 usage · 3 refused by the receiver · 4 not reached or not configured

import { readFileSync } from "node:fs";
import path from "node:path";

import { COMPOSITION_FILE_ROLES, type CompositionFileRole } from "@miadi/hooks-core";

import { platformSource, postCloudEvent, type CloudEvent, type Delivery } from "./cloudevent";
import { buildCompositionDelivery, deliverComposition, type FileSpec } from "./delivery";
import { readKeptEvents, resendEvents } from "./resend";

type Args = { _: string[]; one: Record<string, string>; many: Record<string, string[]>; flags: Set<string> };
const MANY = new Set(["file"]);
const FLAGS = new Set(["dry-run", "print", "help"]);

function parse(argv: string[]): Args {
  const a: Args = { _: [], one: {}, many: {}, flags: new Set() };
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i];
    if (!t.startsWith("--")) {
      a._.push(t);
      continue;
    }
    const key = t.slice(2);
    if (FLAGS.has(key)) {
      a.flags.add(key);
      continue;
    }
    const value = argv[++i];
    if (value === undefined) throw new Error(`--${key} needs a value`);
    if (MANY.has(key)) (a.many[key] ??= []).push(value);
    else a.one[key] = value;
  }
  return a;
}

function usage(): string {
  return readFileSync(__filename, "utf8").split("\n").filter((l) => l.startsWith("//")).slice(0, 18).map((l) => l.slice(3)).join("\n");
}

function fileSpec(value: string): FileSpec {
  const at = value.lastIndexOf(":");
  const role = at > 0 ? value.slice(at + 1) : "";
  if (role && (COMPOSITION_FILE_ROLES as readonly string[]).includes(role)) return { path: value.slice(0, at), role: role as CompositionFileRole };
  return value;
}

function report(d: Delivery): number {
  if (d.sent) {
    process.stdout.write(`${JSON.stringify({ status: d.status, ...(d.body as object) })}\n`);
    return 0;
  }
  process.stderr.write(`miadi-platform-events: ${d.status ? `HTTP ${d.status}: ` : ""}${d.reason}\n`);
  return d.status !== undefined && d.status < 500 ? 3 : 4;
}

function webhook(urlVar: string, tokenVar: string): { url: string; token?: string } | null {
  const url = process.env[urlVar]?.trim();
  if (!url) {
    process.stderr.write(`miadi-platform-events: ${urlVar} is not set; nothing was sent\n`);
    return null;
  }
  return { url, token: process.env[tokenVar]?.trim() || undefined };
}

async function main(argv: string[]): Promise<number> {
  const a = parse(argv);
  const command = a._[0];
  if (!command || a.flags.has("help")) {
    process.stdout.write(`${usage()}\n`);
    return command ? 0 : 2;
  }
  const dryRun = a.flags.has("dry-run");

  if (command === "deliver") {
    for (const need of ["episode", "purpose", "composition"]) if (!a.one[need]) throw new Error(`deliver needs --${need}`);
    if (!a.many.file?.length) throw new Error("deliver needs at least one --file");
    const slug = a.one.composition;
    const root = process.env.MIADI_COMPOSITION_DIR?.trim();
    const built = await buildCompositionDelivery({
      episode: a.one.episode,
      purpose: a.one.purpose,
      ...(a.one["words-file"] ? { words: readFileSync(a.one["words-file"], "utf8") } : {}),
      composition: {
        slug,
        ...(a.one.title ? { title: a.one.title } : {}),
        ...(a.one.label ? { label: a.one.label } : {}),
        ...(a.one.composer ? { composer: a.one.composer } : {}),
        ...(a.one.person ? { person: a.one.person } : {})
      },
      files: a.many.file.map(fileSpec),
      source: platformSource(a.one.agent ?? a.one.composer ?? "composer"),
      ...(root ? { compositionDir: path.join(root, slug) } : {})
    });
    if (a.flags.has("print")) {
      process.stdout.write(`${JSON.stringify(built.event, null, 2)}\n`);
      return 0;
    }
    const to = webhook("MIADI_COMPOSITION_DELIVERY_URL", "MIADI_COMPOSITION_DELIVERY_TOKEN");
    if (!to) return 4;
    return report(await deliverComposition(to.url, built, { token: to.token, dryRun }));
  }

  if (command === "send" || command === "resend") {
    const file = a._[1];
    if (!file) throw new Error(`${command} needs a file`);
    const to = webhook("MIADI_MENTORSHIP_WEBHOOK_URL", "MIADI_MENTORSHIP_WEBHOOK_TOKEN");
    if (!to) return 4;
    if (command === "send") return report(await postCloudEvent(to.url, JSON.parse(readFileSync(file, "utf8")) as CloudEvent, { token: to.token, dryRun }));
    const r = await resendEvents(to.url, readKeptEvents(file), { token: to.token, dryRun });
    process.stdout.write(`${JSON.stringify(r)}\n`);
    return r.unreached.length ? 4 : r.refused.length ? 3 : 0;
  }

  throw new Error(`unknown command ${command}; deliver, send or resend`);
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: Error) => {
    process.stderr.write(`miadi-platform-events: ${error.message}\n`);
    process.exit(2);
  }
);
