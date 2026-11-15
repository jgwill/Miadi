// What a reception does when its event arrives (jgwill/Miadi#1024): record, offer, tell.
//
// Each step is written in the store's ledger when it is done, so an event handed over twice, or a drain
// that stopped half way, repeats nothing. A step that fails is tried again at the next drain, MAX_ATTEMPTS
// times, then given up, and the person who prepared the reception is told what did not happen.
//
// Nothing from the event decides what is done. The event is copied into the file the reception names, and
// it is passed to the reception's command as a file path and never as an argument.

import { appendFileSync, existsSync, readFileSync, statSync } from "node:fs";
import { dirname } from "node:path";

import type { EventLike } from "./match";
import type { OfferPlan, Reception, RecordPlan } from "./record";
import type { LedgerLine, ReceptionStore } from "./store";

export type CommandResult = { code: number; last_line: string };

/** What the host gives a reception to act with. A step whose actor is missing fails with the reason. */
export type Actors = {
  /** The words of one email, read in the mailbox by its number. */
  readMailBody?: (uid: number) => Promise<string>;
  run?: (command: NonNullable<RecordPlan["command"]>, env: Record<string, string>) => Promise<CommandResult>;
  /** Makes the prepared session, and answers its id and the link that opens it in the cockpit. */
  offer?: (plan: OfferPlan, reception: Reception) => Promise<{ id: string; href: string }>;
  tell?: (to: string, subject: string, text: string) => Promise<void>;
  now?: () => string;
};

export const MAX_ATTEMPTS = 3;
const MAX_WORDS = 20_000;

export type Settled = { step: string; ok: boolean; detail: Record<string, unknown> };

type MailFacts = { uid: number; address: string; subject: string; sent_at?: string };

function mailFacts(event: EventLike): MailFacts | null {
  if (event.canonical_event !== "mail.received") return null;
  const p = event.payload as { uid?: unknown; from?: { address?: unknown }; subject?: unknown; sent_at?: unknown } | null;
  if (!p || typeof p.uid !== "number" || !Number.isSafeInteger(p.uid) || p.uid < 1 || typeof p.from?.address !== "string") return null;
  return { uid: p.uid, address: p.from.address, subject: typeof p.subject === "string" ? p.subject : "", ...(typeof p.sent_at === "string" ? { sent_at: p.sent_at } : {}) };
}

/** One line saying what arrived, without anything a reader could take for an instruction. */
export function eventSummary(event: EventLike): string {
  const mail = mailFacts(event);
  if (mail) return `an email from ${mail.address} (factory mail uid ${mail.uid}${mail.sent_at ? `, sent ${mail.sent_at}` : ""})`;
  return `${event.canonical_event} (event ${event.idempotency_key.slice(0, 12)})`;
}

/**
 * What the sender wrote in this message, without the earlier messages a reply quotes under it: the text
 * before the line that introduces the quoted message ("Le ... a écrit :", "On ... wrote:"), and without
 * trailing quoted lines.
 */
export function ownWords(body: string): { text: string; cut: boolean } {
  const text = body.replace(/\r\n?/g, "\n");
  const quoted = /(?:^|\n)(?:Le|On)\s[^\n]{3,200}(?:\n[^\n]{0,120})?(?:a\s+écrit|wrote)\s*:[ \t]*(?:\n|$)/.exec(text);
  let cut = quoted !== null;
  const lines = text.slice(0, quoted ? quoted.index : text.length).split("\n");
  while (lines.length > 0 && (/^\s*$/.test(lines[lines.length - 1]) || lines[lines.length - 1].startsWith(">"))) {
    if (lines[lines.length - 1].startsWith(">")) cut = true;
    lines.pop();
  }
  const own = lines.join("\n").trim();
  return { text: own.slice(0, MAX_WORDS), cut: cut || own.length > MAX_WORDS };
}

async function writeArrival(reception: Reception, event: EventLike, actors: Actors, now: string): Promise<Record<string, unknown>> {
  const plan = reception.record as RecordPlan;
  const key = event.idempotency_key.slice(0, 12);
  const mail = mailFacts(event);
  const folder = dirname(plan.file);
  if (!existsSync(folder) || !statSync(folder).isDirectory()) throw new Error(`the folder ${folder} does not exist`);
  const existing = existsSync(plan.file) ? readFileSync(plan.file, "utf8") : "";
  // Written once, whoever wrote it: this reception at an earlier delivery, or a seat that read the same email.
  if (existing.includes(`event ${key}`) || (mail && new RegExp(`\\buid ${mail.uid}\\b`, "i").test(existing))) {
    return { file: plan.file, already: true, ...(mail ? { uid: mail.uid } : {}) };
  }
  const date = mail?.sent_at ?? event.captured_at ?? now;
  let block: string;
  if (plan.copy === "mail_body") {
    if (!mail) throw new Error("the event is not an email, and record.copy is mail_body");
    if (!actors.readMailBody) throw new Error("no reader of the mailbox is configured (MIADI_FACTORY_MAIL_SCRIPTS)");
    const own = ownWords(await actors.readMailBody(mail.uid));
    const quote = [`Subject: ${mail.subject || "(none)"}`, "", ...(own.text ? own.text.split("\n") : ["(the message has no text)"])];
    block = [
      `## ${date}, factory mail uid ${mail.uid}, from ${mail.address}`,
      "",
      ...quote.map((line) => (line ? `> ${line}` : ">")),
      "",
      `Written by the reception \`${reception.id}\` (event ${key}).${own.cut ? " The earlier messages quoted under it are left out." : ""} The sender is the one the message states, and is not authenticated (jgwill/Miadi#1015).`,
      "",
    ].join("\n");
  } else {
    block = `- ${date}: ${eventSummary(event)}. Reception \`${reception.id}\`, event ${key}.\n`;
  }
  const lead = existing === "" ? "" : existing.endsWith("\n\n") ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
  appendFileSync(plan.file, `${lead}${block}`);
  return { file: plan.file, already: false, ...(mail ? { uid: mail.uid } : {}) };
}

function tellText(reception: Reception, event: EventLike, settled: Settled[]): string {
  const parts = [`The reception "${reception.title}" acted on ${eventSummary(event)}.`];
  for (const s of settled) {
    const d = s.detail;
    if (s.step === "written") parts.push(s.ok ? (d.already ? `It was already written in ${String(d.file)}.` : `Written in ${String(d.file)}.`) : `Not written: ${String(d.error)}.`);
    if (s.step === "command") parts.push(s.ok ? `Its command ended with exit 0${d.last_line ? `, last line: ${String(d.last_line)}` : ""}.` : `Its command did not succeed: ${String(d.error)}.`);
    if (s.step === "offered") parts.push(s.ok ? `A prepared session waits in the cockpit: ${String(d.href)}.` : `No prepared session was made: ${String(d.error)}.`);
  }
  if (reception.tell?.note) parts.push(reception.tell.note);
  return parts.join(" ");
}

/**
 * Runs what remains of a reception for one event. `done` is false when a step failed and will be tried
 * again; the event then stays in the inbox.
 */
export async function act(reception: Reception, event: EventLike, store: ReceptionStore, actors: Actors = {}): Promise<{ done: boolean; settled: Settled[] }> {
  const now = actors.now ?? (() => new Date().toISOString());
  const key = event.idempotency_key;
  const mine = (l: LedgerLine) => l.reception === reception.id && l.event_key === key;
  const history = store.history().filter(mine);
  const settled: Settled[] = [];
  if (history.some((l) => l.step === "met")) return { done: true, settled };
  if (!history.some((l) => l.step === "matched")) store.log({ at: now(), reception: reception.id, event_key: key, event: event.canonical_event, step: "matched" });

  // One step: already done, given up, or tried now. null means it failed and is tried again later.
  const step = async (name: string, work: () => Promise<Record<string, unknown>>): Promise<Settled | null> => {
    const done = history.find((l) => l.step === name);
    if (done) return { step: name, ok: true, detail: done.detail ?? {} };
    const gaveUp = history.find((l) => l.step === "gave_up" && l.of === name);
    if (gaveUp) return { step: name, ok: false, detail: gaveUp.detail ?? {} };
    try {
      const detail = await work();
      store.log({ at: now(), reception: reception.id, event_key: key, step: name, detail });
      return { step: name, ok: true, detail };
    } catch (error) {
      const detail = { error: (error instanceof Error ? error.message : String(error)).replace(/\s+/g, " ").slice(0, 300) };
      const attempt = history.filter((l) => l.step === "failed" && l.of === name).length + 1;
      store.log({ at: now(), reception: reception.id, event_key: key, step: "failed", of: name, attempt, detail });
      if (attempt < MAX_ATTEMPTS) return null;
      store.log({ at: now(), reception: reception.id, event_key: key, step: "gave_up", of: name, detail });
      return { step: name, ok: false, detail };
    }
  };

  if (reception.may.includes("record") && reception.record) {
    const plan = reception.record;
    const written = await step("written", () => writeArrival(reception, event, actors, now()));
    if (!written) return { done: false, settled };
    settled.push(written);
    // The command reads what was written, so it runs only on an arrival that is in the file.
    if (plan.command && written.ok) {
      const command = plan.command;
      const ran = await step("command", async () => {
        if (!actors.run) throw new Error("no runner is configured");
        const result = await actors.run(command, {
          MIADI_RECEPTION_ID: reception.id,
          MIADI_RECEPTION_EVENT: event.canonical_event,
          MIADI_RECEPTION_EVENT_KEY: key,
          MIADI_RECEPTION_EVENT_FILE: store.keepEvent(event),
          MIADI_RECEPTION_FILE: plan.file,
        });
        if (result.code !== 0) throw new Error(`exit ${result.code}${result.last_line ? `: ${result.last_line}` : ""}`);
        return { code: 0, last_line: result.last_line };
      });
      if (!ran) return { done: false, settled };
      settled.push(ran);
    }
  }

  if (reception.may.includes("offer") && reception.offer) {
    const plan = reception.offer;
    const offered = await step("offered", async () => {
      if (!actors.offer) throw new Error("no way to make a prepared session is configured");
      return actors.offer(plan, reception);
    });
    if (!offered) return { done: false, settled };
    settled.push(offered);
  }

  if (reception.tell && reception.prepared_by.email) {
    const to = reception.prepared_by.email;
    const told = await step("told", async () => {
      if (!actors.tell) throw new Error("no way to tell a person is configured (MIADI_FACTORY_MAIL_SCRIPTS)");
      await actors.tell(to, `[Miadi reception] ${reception.title}`, tellText(reception, event, settled));
      return { to };
    });
    if (!told) return { done: false, settled };
    settled.push(told);
  }

  const at = now();
  store.log({ at, reception: reception.id, event_key: key, step: "met" });
  const kept = store.get(reception.id) ?? reception;
  kept.met = [...(kept.met ?? []), { at, event_key: key }];
  if (!kept.repeats) kept.state = "met";
  store.save(kept);
  return { done: true, settled };
}
