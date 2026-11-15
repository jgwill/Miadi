// A reception: what the factory does when an expected event arrives (jgwill/Miadi#1024).
//
// A person prepares it once. It names the event it expects, what was prepared for that event, who prepared
// it and what it may do. Nothing in it comes from the event: the file it writes, the command it runs and the
// session it offers are the preparer's, fixed before the event exists.

export type Scalar = string | number | boolean;

/** One thing that must be true of the event's payload. `path` reads it by dotted keys. */
export type Condition =
  | { path: string; equals: Scalar }
  /** The value at `path` is one of these. */
  | { path: string; in: Scalar[] }
  /** The list at `path` holds one of these. */
  | { path: string; includes_any: Scalar[] }
  /** One of these conditions holds. */
  | { any: Condition[] };

export const RECEPTION_ACTS = ["record", "offer"] as const;
export type ReceptionAct = (typeof RECEPTION_ACTS)[number];

export type RecordPlan = {
  /** The file the arrival is written into, with its date. */
  file: string;
  /** `facts`: one line saying what arrived. `mail_body`: the words of the email, read in the mailbox. */
  copy: "facts" | "mail_body";
  /** Run once the arrival is written: a program and its arguments, never a shell line. */
  command?: { argv: string[]; cwd?: string; timeout_seconds?: number };
};

/** A prepared session, as POST /api/tide/prepared takes it (jgwill/Miadi#1022). */
export type OfferPlan = {
  team: string;
  session: string;
  folder: string;
  launch: string | null;
  model: string | null;
  remote: boolean;
  prompt: string | null;
  note: string | null;
  shown_to: string[];
};

export type Reception = {
  id: string;
  title: string;
  state: "waiting" | "met" | "withdrawn";
  expects: { event: string; where: Condition[] };
  /** What was prepared for the event, in words, for whoever reads the record. */
  prepared: string;
  prepared_by: { kind: "person" | "agent"; name: string; email?: string };
  prepared_at: string;
  may: ReceptionAct[];
  record?: RecordPlan;
  offer?: OfferPlan;
  /** Tell the person who prepared it one line when it has acted. `note` is added to that line. */
  tell?: { note?: string };
  /** false: met by its first event. true: it keeps waiting for the next one. */
  repeats: boolean;
  met?: { at: string; event_key: string }[];
  withdrawn?: { at: string; by: string };
};

export const RECEPTION_ID = /^[a-z0-9][a-z0-9-]{2,63}$/;
const EVENT_NAME = /^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*){1,5}$/;
const PATH = /^[a-z_][a-z0-9_]*(?:\.[a-z_][a-z0-9_]*){0,5}$/;
const EMAIL = /^[^\s@<>"',;:\\()[\]]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9.-]{0,251}[A-Za-z0-9])?$/;

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const isScalar = (v: unknown): v is Scalar => (typeof v === "string" && v.length <= 1000) || (typeof v === "number" && Number.isFinite(v)) || typeof v === "boolean";
const oneLine = (v: unknown, max: number): string | null => (typeof v === "string" && v.trim() && v.length <= max && !/[\r\n]/.test(v) ? v.trim() : null);
const absolute = (v: unknown): v is string => typeof v === "string" && v.startsWith("/") && v.length <= 1000 && !v.split("/").includes("..") && !v.includes("\0");

function condition(raw: unknown, depth: number): Condition | string {
  if (!isObject(raw)) return "a condition must be an object";
  if ("any" in raw) {
    if (depth > 0) return "`any` holds plain conditions, not another `any`";
    if (!Array.isArray(raw.any) || raw.any.length < 1 || raw.any.length > 20) return "`any` lists 1 to 20 conditions";
    const inner: Condition[] = [];
    for (const item of raw.any) {
      const c = condition(item, depth + 1);
      if (typeof c === "string") return c;
      inner.push(c);
    }
    return { any: inner };
  }
  if (typeof raw.path !== "string" || !PATH.test(raw.path)) return "a condition's path names a field of the event's payload, such as from.address";
  const list = (v: unknown) => Array.isArray(v) && v.length >= 1 && v.length <= 100 && v.every(isScalar);
  if ("equals" in raw) return isScalar(raw.equals) ? { path: raw.path, equals: raw.equals } : "`equals` takes one text, number or true/false";
  if ("in" in raw) return list(raw.in) ? { path: raw.path, in: raw.in as Scalar[] } : "`in` lists 1 to 100 values";
  if ("includes_any" in raw) return list(raw.includes_any) ? { path: raw.path, includes_any: raw.includes_any as Scalar[] } : "`includes_any` lists 1 to 100 values";
  return "a condition says `equals`, `in`, `includes_any` or `any`";
}

/** A reception as a person wrote it, checked, or the reason it is refused. */
export function parseReception(raw: unknown, now: string = new Date().toISOString()): { reception: Reception } | { error: string } {
  if (!isObject(raw)) return { error: "a reception is a JSON object" };
  if (typeof raw.id !== "string" || !RECEPTION_ID.test(raw.id)) return { error: "id: 3 to 64 lowercase letters, digits and dashes" };
  const title = oneLine(raw.title, 200);
  if (!title) return { error: "title: one line, at most 200 characters" };

  const expects = raw.expects;
  if (!isObject(expects) || typeof expects.event !== "string" || !EVENT_NAME.test(expects.event)) return { error: "expects.event names one event, such as mail.received" };
  if (!Array.isArray(expects.where) || expects.where.length < 1 || expects.where.length > 20) return { error: "expects.where lists 1 to 20 conditions: a reception names its event, it does not take every event of a kind" };
  const where: Condition[] = [];
  for (const item of expects.where) {
    const c = condition(item, 0);
    if (typeof c === "string") return { error: `expects.where: ${c}` };
    where.push(c);
  }

  if (typeof raw.prepared !== "string" || !raw.prepared.trim() || raw.prepared.length > 2000) return { error: "prepared: say what was prepared for the event, at most 2000 characters" };
  const by = raw.prepared_by;
  if (!isObject(by) || (by.kind !== "person" && by.kind !== "agent")) return { error: "prepared_by.kind is person or agent" };
  const byName = oneLine(by.name, 80);
  if (!byName) return { error: "prepared_by.name: one line, at most 80 characters" };
  if (by.email !== undefined && (typeof by.email !== "string" || !EMAIL.test(by.email))) return { error: "prepared_by.email must be an address" };

  if (!Array.isArray(raw.may) || raw.may.length < 1) return { error: "may lists what the reception may do: record, offer" };
  if (raw.may.includes("start")) return { error: "may: start is not offered. An event does not start an agent, and an email cannot until its sender is authenticated (jgwill/Miadi#1015)" };
  if (!raw.may.every((a) => (RECEPTION_ACTS as readonly unknown[]).includes(a))) return { error: "may lists record and offer, nothing else" };
  const may = [...new Set(raw.may as ReceptionAct[])];

  let record: RecordPlan | undefined;
  if (may.includes("record")) {
    const r = raw.record;
    if (!isObject(r) || !absolute(r.file)) return { error: "record.file is the full path of the file the arrival is written into" };
    if (r.copy !== "facts" && r.copy !== "mail_body") return { error: "record.copy is facts or mail_body" };
    if (r.copy === "mail_body" && expects.event !== "mail.received") return { error: "record.copy mail_body is for a reception that expects mail.received" };
    record = { file: r.file, copy: r.copy };
    if (r.command !== undefined) {
      const c = r.command;
      if (!isObject(c) || !Array.isArray(c.argv) || c.argv.length < 1 || c.argv.length > 40 || !c.argv.every((a) => typeof a === "string" && a.length <= 2000 && !a.includes("\0"))) return { error: "record.command.argv lists the program and its arguments, 1 to 40 texts" };
      if (!absolute(c.argv[0])) return { error: "record.command.argv starts with the full path of the program" };
      if (c.cwd !== undefined && !absolute(c.cwd)) return { error: "record.command.cwd is a full path" };
      const timeout = c.timeout_seconds ?? 300;
      if (typeof timeout !== "number" || !Number.isInteger(timeout) || timeout < 1 || timeout > 3600) return { error: "record.command.timeout_seconds is 1 to 3600" };
      record.command = { argv: c.argv as string[], ...(c.cwd ? { cwd: c.cwd as string } : {}), timeout_seconds: timeout };
    }
  } else if (raw.record !== undefined) return { error: "record is given, and may does not list record" };

  let offer: OfferPlan | undefined;
  if (may.includes("offer")) {
    const o = raw.offer;
    if (!isObject(o)) return { error: "offer is the prepared session: team, session, folder, launch, model, remote, prompt, note, shown_to" };
    const text = (v: unknown, max: number) => typeof v === "string" && v.length > 0 && v.length <= max;
    const orNull = (v: unknown, max: number) => v === null || v === undefined || text(v, max);
    if (!text(o.team, 40) || !text(o.session, 200) || !absolute(o.folder)) return { error: "offer names a team, a session and a folder by its full path" };
    if (!orNull(o.launch, 200) || !orNull(o.model, 200) || !orNull(o.prompt, 100_000) || !orNull(o.note, 500)) return { error: "offer.launch, model, prompt and note are texts or null" };
    if (!Array.isArray(o.shown_to) || o.shown_to.length < 1 || o.shown_to.length > 50 || !o.shown_to.every((p) => text(p, 200))) return { error: "offer.shown_to names the people who see the prepared session, at least one" };
    offer = {
      team: o.team as string,
      session: o.session as string,
      folder: o.folder as string,
      launch: (o.launch as string | null | undefined) ?? null,
      model: (o.model as string | null | undefined) ?? null,
      remote: o.remote === true,
      prompt: (o.prompt as string | null | undefined) ?? null,
      note: (o.note as string | null | undefined) ?? null,
      shown_to: o.shown_to as string[],
    };
  } else if (raw.offer !== undefined) return { error: "offer is given, and may does not list offer" };

  let tell: { note?: string } | undefined;
  if (raw.tell !== undefined && raw.tell !== false) {
    if (!by.email) return { error: "tell needs prepared_by.email: the person who prepared it is the one told" };
    const t = raw.tell === true ? {} : raw.tell;
    if (!isObject(t)) return { error: "tell is true, or { note }" };
    if (t.note !== undefined && !oneLine(t.note, 300)) return { error: "tell.note: one line, at most 300 characters" };
    tell = t.note !== undefined ? { note: oneLine(t.note, 300) as string } : {};
  }

  const state = raw.state ?? "waiting";
  if (state !== "waiting" && state !== "met" && state !== "withdrawn") return { error: "state is waiting, met or withdrawn" };
  const preparedAt = typeof raw.prepared_at === "string" && !Number.isNaN(Date.parse(raw.prepared_at)) ? new Date(Date.parse(raw.prepared_at)).toISOString() : now;

  return {
    reception: {
      id: raw.id,
      title,
      state,
      expects: { event: expects.event, where },
      prepared: raw.prepared.trim(),
      prepared_by: { kind: by.kind, name: byName, ...(by.email ? { email: (by.email as string).toLowerCase() } : {}) },
      prepared_at: preparedAt,
      may,
      ...(record ? { record } : {}),
      ...(offer ? { offer } : {}),
      ...(tell ? { tell } : {}),
      repeats: raw.repeats === true,
      ...(Array.isArray(raw.met) ? { met: raw.met as Reception["met"] } : {}),
      ...(isObject(raw.withdrawn) ? { withdrawn: raw.withdrawn as Reception["withdrawn"] } : {}),
    },
  };
}
