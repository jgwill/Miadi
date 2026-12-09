/**
 * Talking circles and ceremonies through the connector (jgwill/Miadi#1232, steps 2, 3, 4 and 6):
 * an episode's circles, a circle's ceremonies, one ceremony with what its reader may do there, its
 * turns, replies and diary entries read page by page with a cursor, and a turn, a reply or a diary
 * entry written to one ceremony named by its whole id.
 *
 * Every call goes to Miadi's own doors with the signed-in person's token, so Miadi's read rule and
 * seat rule decide. This file narrows what it shows and never widens it:
 *   GET  /api/chronicle/episodes/<ref>/wheel      an episode's circles, as this reader may see them
 *   GET  /api/circles/<id>                        one circle, its members, the ceremonies this reader reads
 *   GET  /api/ceremony/<id>                       one ceremony whole: turns, replies, diary and can
 *   POST /api/ceremony/<id>/turns                 a turn (create_beats and a seat in the circle)
 *   POST /api/ceremony/<id>/turns/<turn>/respond  a reply under a turn (the same)
 *   POST /api/ceremony/<id>/diary                 a diary entry (create_beats and the ceremony's read rule)
 *
 * The connector keeps one thing of its own here: the receipt of each write, under the person's
 * idempotency key, so a retried call returns the first contribution instead of writing a second.
 * A write Miadi refuses is answered with its refusal. It never becomes an episode comment or a
 * connector record.
 */
import { createHash } from "node:crypto";
import { join } from "node:path";
import { z } from "zod";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { AuthInfo } from "@modelcontextprotocol/sdk/server/auth/types.js";
import type { ConnectorConfig } from "./config.js";
import { MiadiError, type MiadiClient } from "./miadi.js";
import type { MiadiPerson } from "./people.js";
import { JsonFile } from "./store.js";

type Extra = { authInfo?: AuthInfo };

export const CONTRIBUTION_KINDS = ["turn", "reply", "diary_entry"] as const;
export type ContributionKind = (typeof CONTRIBUTION_KINDS)[number];
/** The diary's entry types and phases, as Miadi's diary door accepts them (app/api/ceremony/[id]/diary/route.ts). */
export const DIARY_ENTRY_TYPES = ["intention", "observation", "hypothesis", "data", "synthesis", "action", "reflection", "learning"] as const;
export const DIARY_PHASES = ["miigwechiwendam", "nindokendaan", "ningwaab", "nindoodam", "migwech"] as const;
/** The phase Miadi's diary door gives an entry that names none. */
export const DEFAULT_DIARY_PHASE = "nindokendaan";

export interface CeremonyToolDeps {
  config: ConnectorConfig;
  miadi: MiadiClient;
  /** tools.ts's wrap: a refusal becomes an isError answer with its code. */
  wrap: (fn: (args: any, extra: Extra) => Promise<unknown>) => unknown;
  who: (extra: Extra) => { person: MiadiPerson; auth: AuthInfo };
  requireContribute: (auth: AuthInfo) => void;
  refuse: (code: string, message: string, detail?: unknown) => Error;
  /** The OAuth client this request came through, with the name it registered. */
  clientOf: (auth: AuthInfo) => { client_id: string; client_name?: string };
  /** An episode reference made safe for a URL, or a refusal (tools.ts). */
  checkedEpisodeRef: (episode: string) => string;
  annotations: { read: Record<string, boolean>; write: Record<string, boolean> };
}

// ── receipts: the one thing kept here ────────────────────────────────────

export interface ContributionReceipt {
  person_id: string;
  ceremony_id: string;
  kind: ContributionKind;
  /** What was asked, hashed: the same key asking for something else is refused. */
  fingerprint: string;
  started_at: string;
  /** The same speaker's contributions of this kind and text already in the ceremony when the write started: an interrupted write is the one that is not among them. */
  preexisting?: string[];
  /** The id Miadi gave it. Absent while the write has not answered. */
  native_id?: string;
  at?: string;
  client: { client_id: string; client_name?: string };
  agent: string | null;
}
interface ReceiptState {
  v: 1;
  by_key: Record<string, ContributionReceipt>;
}
const emptyReceipts = (): ReceiptState => ({ v: 1, by_key: {} });

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

// ── cursors ──────────────────────────────────────────────────────────────

interface Position {
  at: string;
  id: string;
}
const encodeCursor = (value: Record<string, unknown>) => Buffer.from(JSON.stringify({ v: 1, ...value })).toString("base64url");
function decodeCursor(cursor: string): Record<string, unknown> | null {
  try {
    const parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
    return parsed && typeof parsed === "object" && parsed.v === 1 ? parsed : null;
  } catch {
    return null;
  }
}
const after = (a: Position, b: Position) => (a.at === b.at ? a.id > b.id : a.at > b.at);

// ── addresses ────────────────────────────────────────────────────────────

const ID = /^[A-Za-z0-9][A-Za-z0-9:._-]{2,199}$/;
export function ceremonyIdOf(input: string): string | null {
  const id = input.trim().replace(/^miadi-ceremony:(\/\/)?/i, "").replace(/\/+$/, "");
  return ID.test(id) ? id : null;
}
export function circleIdOf(input: string): string | null {
  const id = input.trim().replace(/^miadi-circle:(\/\/)?/i, "").replace(/\/+$/, "");
  return ID.test(id) ? id : null;
}
/** Whether a written episode reference names this episode: by its number, or by its folder. */
export function namesEpisode(written: string, episode: { episode_path?: string | null; episode_number?: number | null }): boolean {
  const ref = written.trim().replace(/^miadi-chronicle:(\/\/)?/i, "").replace(/^chronicle:/i, "").replace(/\/+$/, "");
  const number = /^(?:ep)?0*(\d+)$/i.exec(ref);
  if (number) return typeof episode.episode_number === "number" && episode.episode_number === Number(number[1]);
  return typeof episode.episode_path === "string" && episode.episode_path === ref;
}

// ── what a ceremony holds, as items ──────────────────────────────────────

export interface ContributionItem {
  kind: ContributionKind;
  id: string;
  at: string;
  actor: { id: string | null; name: string | null; being: "human" | "agent" | null };
  text: string;
  title?: string;
  /** A reply: the turn it answers, and how (reply, makes-sense, does-not-make-sense). */
  reply_to?: string;
  stance?: string;
  /** A turn: what produced it (Miadi's origin), who witnessed it, the reactions it holds. */
  source?: unknown;
  witnesses?: Array<{ id: string; name: string }>;
  reactions?: unknown;
  /** A diary entry. */
  entry_type?: string;
  phase?: string;
  tags?: string[];
  /** Written through this connector: the client and the agent its receipt names. */
  via?: { client: string; agent: string | null };
}

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** Turns, the replies under them and diary entries, oldest first: what GET /api/ceremony/<id> answers, flattened. */
export function itemsOf(view: any, receipts: ContributionReceipt[] = []): ContributionItem[] {
  const names: Record<string, string> = view?.names ?? {};
  const beings: Record<string, string> = view?.beings ?? {};
  const actor = (id: unknown, name?: unknown) => {
    const pid = str(id);
    return { id: pid, name: str(name) ?? (pid ? (names[pid] ?? null) : null), being: pid && beings[pid] ? (beings[pid] === "agent" ? ("agent" as const) : ("human" as const)) : null };
  };
  const viaOf = new Map(receipts.filter((r) => r.native_id).map((r) => [r.native_id!, { client: r.client.client_name ?? r.client.client_id, agent: r.agent }]));
  const via = (id: string) => (viaOf.has(id) ? { via: viaOf.get(id)! } : {});
  const out: ContributionItem[] = [];
  for (const t of Array.isArray(view?.turns) ? view.turns : []) {
    if (!str(t?.id)) continue;
    out.push({
      kind: "turn",
      id: t.id,
      at: str(t.timestamp) ?? "",
      actor: actor(t.speaker, t.speaker_name),
      title: str(t.title) ?? undefined,
      text: str(t.prose) ?? str(t.description) ?? "",
      source: t.origin ?? null,
      witnesses: (Array.isArray(t.witnesses) ? t.witnesses : []).map((w: string, i: number) => ({ id: w, name: t.witness_names?.[i] ?? names[w] ?? w })),
      reactions: Array.isArray(t.reactions) ? t.reactions : [],
      ...via(t.id),
    });
    for (const r of Array.isArray(t.responses) ? t.responses : []) {
      if (!str(r?.id)) continue;
      out.push({
        kind: "reply",
        id: r.id,
        at: str(r.timestamp) ?? "",
        actor: actor(r.speaker, r.speaker_name),
        text: str(r.note) ?? "",
        reply_to: str(r.turn_id) ?? t.id,
        stance: str(r.stance) ?? undefined,
        ...via(r.id),
      });
    }
  }
  for (const d of Array.isArray(view?.diary) ? view.diary : []) {
    if (!str(d?.id)) continue;
    out.push({
      kind: "diary_entry",
      id: d.id,
      at: str(d.timestamp) ?? "",
      actor: actor(d.participant, d.metadata?.participant_name),
      text: str(d.content) ?? "",
      entry_type: str(d.entryType) ?? undefined,
      phase: str(d.phase) ?? undefined,
      tags: Array.isArray(d.metadata?.tags) ? d.metadata.tags.filter((x: unknown) => typeof x === "string") : [],
      ...via(d.id),
    });
  }
  return out.sort((a, b) => (a.at === b.at ? (a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : a.at < b.at ? -1 : 1));
}

/** What the reader may do in this ceremony, from Miadi's own can, with what Miadi's write doors also refuse. */
export function mayOf(view: any) {
  const can = view?.can ?? {};
  const closed = view?.closed === true;
  return {
    read: true,
    speak: can.speak === true && !closed,
    reply: can.respond === true && !closed,
    write_diary: can.diary === true,
  };
}

export function registerCeremonyTools(server: McpServer, deps: CeremonyToolDeps): void {
  const { config, miadi, wrap, who, refuse } = deps;
  const register = server.registerTool.bind(server) as unknown as (name: string, spec: unknown, cb: unknown) => unknown;
  const receipts = new JsonFile<ReceiptState>(join(config.stateDir, "ceremony-contributions.json"), emptyReceipts);
  const receiptsFor = (ceremonyId: string) => Object.values(receipts.read().by_key).filter((r) => r.ceremony_id === ceremonyId);
  const roomOf = (ceremonyId: string) => `${config.miadiPublicUrl}/ceremony/${encodeURIComponent(ceremonyId)}`;
  const circlePageOf = (circleId: string) => `${config.miadiPublicUrl}/circles/${encodeURIComponent(circleId)}`;

  /** A read at a Miadi door, its refusals said as the connector says them. Nothing is read past a refusal. */
  const ask = async (token: string, path: string, what: string): Promise<any> => {
    try {
      return await miadi.get(token, path);
    } catch (error) {
      throw refusalOf(error, what);
    }
  };
  const refusalOf = (error: unknown, what: string): Error => {
    if (!(error instanceof MiadiError)) return error instanceof Error ? error : new Error(String(error));
    const said = error.body && typeof error.body === "object" && typeof (error.body as any).error === "string" ? String((error.body as any).error) : undefined;
    if (error.status === 0) return refuse("unavailable", "Miadi could not be reached. Nothing was read or written.");
    if (error.status === 401) return refuse("unauthenticated", "Miadi did not recognise this sign-in.");
    if (error.status === 403) return refuse("forbidden", `Miadi refuses you this ${what}${said ? `: ${said}` : ""}.`);
    if (error.status === 404) return refuse("not_found", `No ${what} answers to that id, or Miadi does not name it to you.`);
    if (error.status === 409) return refuse("conflict", `Miadi refused: ${said ?? "conflict"}.`);
    if (error.status === 400 || error.status === 422) return refuse("invalid", `Miadi refused the request: ${said ?? "invalid"}.`);
    return error;
  };

  const limitOf = (v: unknown, dflt: number, max: number) => Math.min(max, Math.max(1, typeof v === "number" ? Math.floor(v) : dflt));
  /** A page of a list read whole: the cursor is a position in it, for this scope only. */
  const pageOf = <T,>(items: T[], cursor: string | undefined, limit: number, scope: string) => {
    let start = 0;
    if (cursor) {
      const c = decodeCursor(cursor);
      if (!c || c.s !== scope || typeof c.o !== "number" || c.o < 0) throw refuse("invalid_cursor", "This cursor was not given for this list. Call again without it.");
      start = c.o;
    }
    const slice = items.slice(start, start + limit);
    const next = start + slice.length < items.length ? encodeCursor({ s: scope, o: start + slice.length }) : null;
    return { slice, next_cursor: next, total: items.length };
  };

  // ── list_episode_circles ─────────────────────────────────────────────

  register(
    "list_episode_circles",
    {
      title: "The talking circles of an episode",
      description:
        "Every talking circle of one Chronicle episode that you may see: its Root Circle and the other circles opened for the episode or holding its ceremonies, each with its id, whether you sit in it, how many of its ceremonies for this episode you may read, and whether you may hold a ceremony in it. A private circle you do not sit in is not named. An empty list (state empty) is not a refusal: a refusal comes back as an error (forbidden, not_found). Then call list_circle_ceremonies with a circle's id.",
      inputSchema: {
        episode: z.string().min(1).describe("miadi-chronicle://<n>, an episode number or its folder."),
        limit: z.number().int().min(1).max(100).optional().describe("Circles per page (default 50)."),
        cursor: z.string().max(400).optional().describe("next_cursor of the page before."),
      },
      annotations: deps.annotations.read,
    },
    wrap(async (args: { episode: string; limit?: number; cursor?: string }, extra: Extra) => {
      const { person } = who(extra);
      const ref = deps.checkedEpisodeRef(args.episode);
      const view = await ask(person.token, `/api/chronicle/episodes/${ref}/wheel`, "episode");
      if (!view?.reader) throw refuse("forbidden", "Miadi answered this episode's circles as to a visitor: it did not recognise you as a reader.");
      const hosts = new Set<string>((Array.isArray(view.hosts) ? view.hosts : []).map((h: any) => String(h?.id)));
      const circles = (Array.isArray(view.circles) ? view.circles : [])
        .map((c: any) => ({
          id: String(c.id),
          address: `miadi-circle://${c.id}`,
          name: c.name ?? null,
          root: c.main === true,
          active: c.active === true,
          seated: c.member === true,
          opened_for_episode: c.opened_for === true,
          ceremonies_you_read: typeof c.ceremonies === "number" ? c.ceremonies : 0,
          open_ceremonies_you_read: typeof c.open === "number" ? c.open : 0,
          ...(c.gone ? { gone: true } : {}),
          may: { hold_ceremony: hosts.has(String(c.id)) },
          page: circlePageOf(String(c.id)),
        }))
        .sort((a: any, b: any) => Number(b.root) - Number(a.root) || Number(b.seated) - Number(a.seated) || String(a.name).localeCompare(String(b.name)));
      const ep = view.episode ?? {};
      const page = pageOf(circles, args.cursor, limitOf(args.limit, 50, 100), `episode:${ep.path ?? ref}`);
      return {
        episode: {
          ref: typeof ep.number === "number" ? `miadi-chronicle://${ep.number}` : `chronicle:${ep.path}`,
          number: ep.number ?? null,
          folder: ep.path ?? null,
          title: ep.title ?? null,
          registered_on_wheel: view.registered === true,
        },
        you: view.reader,
        state: circles.length ? "listed" : "empty",
        circles: page.slice,
        total: page.total,
        next_cursor: page.next_cursor,
        may: { create_circle: view.can?.create_circle === true },
        not_shown: "A private circle you do not sit in is not named here, unless it holds a ceremony of this episode that you may read.",
        next: "list_circle_ceremonies with a circle's id lists its ceremonies; get_ceremony and read_ceremony open one.",
      };
    }),
  );

  // ── list_circle_ceremonies ───────────────────────────────────────────

  register(
    "list_circle_ceremonies",
    {
      title: "The ceremonies of a talking circle",
      description:
        "The ceremonies held in one talking circle that you may read, newest first, each with its id, type, intention, when it opened, whether it is closed and the episode it serves, and the circle's members. Use a circle id from list_episode_circles or list_circles. A circle you neither sit in nor may see is refused (forbidden); a circle you see whose ceremonies you may not read answers state empty.",
      inputSchema: {
        circle_id: z.string().min(1).describe("The circle's id (circle:…) or its address miadi-circle://<id>."),
        state: z.enum(["open", "closed", "all"]).optional().describe("Which ceremonies: open, closed, or all (default)."),
        limit: z.number().int().min(1).max(100).optional().describe("Ceremonies per page (default 25)."),
        cursor: z.string().max(400).optional().describe("next_cursor of the page before."),
      },
      annotations: deps.annotations.read,
    },
    wrap(async (args: { circle_id: string; state?: "open" | "closed" | "all"; limit?: number; cursor?: string }, extra: Extra) => {
      const { person } = who(extra);
      const id = circleIdOf(args.circle_id);
      if (!id) throw refuse("invalid_ref", "Name the circle by its id (circle:…) or miadi-circle://<id>.");
      const view = await ask(person.token, `/api/circles/${encodeURIComponent(id)}`, "circle");
      const circle = view?.circle ?? {};
      const seat: string | null = view?.me?.role ?? (circle.facilitator_id === person.id ? "facilitator" : null);
      const all: any[] = Array.isArray(view?.ceremonies) ? view.ceremonies : [];
      const closed = new Set(all.map((c) => c?.closes).filter((x): x is string => typeof x === "string"));
      const openings = all.filter((c) => c && typeof c.id === "string" && !c.closes);
      // Miadi's door answers any signed-in person; the connector shows a private circle only to who sits in it or reads one of its ceremonies.
      if (!seat && person.role !== "admin" && circle.is_public !== true && openings.length === 0) {
        throw refuse("forbidden", "You do not sit in this circle and it is not public. Nothing of it is shown.");
      }
      // Miadi's context for the cards: each episode folder with its number and title (lib/ceremony-context.ts).
      const known: Record<string, { number?: number; title?: string }> = view?.context?.episodes ?? {};
      const ceremonies = openings
        .map((c) => ({
          id: c.id as string,
          address: `miadi-ceremony://${c.id}`,
          type: c.type ?? null,
          direction: c.direction ?? null,
          intention: Array.isArray(c.intentions) ? (c.intentions[0] ?? "") : "",
          intentions: Array.isArray(c.intentions) ? c.intentions : [],
          opened_at: c.timestamp ?? null,
          closed: closed.has(c.id),
          episode: c.episode_path
            ? {
                folder: c.episode_path,
                number: known[c.episode_path]?.number ?? (Number(/-episode-(\d+)-/.exec(c.episode_path)?.[1]) || null),
                ...(known[c.episode_path]?.title ? { title: known[c.episode_path]!.title } : {}),
              }
            : null,
          ...(c.subject_id ? { subject_id: c.subject_id } : {}),
          ...(c.work_kind ? { work_kind: c.work_kind } : {}),
          room: roomOf(c.id),
        }))
        .filter((c) => (args.state === "open" ? !c.closed : args.state === "closed" ? c.closed : true))
        .sort((a, b) => String(b.opened_at ?? "").localeCompare(String(a.opened_at ?? "")) || a.id.localeCompare(b.id));
      const page = pageOf(ceremonies, args.cursor, limitOf(args.limit, 25, 100), `circle:${id}:${args.state ?? "all"}`);
      const members = (Array.isArray(view?.members) ? view.members : []).map((m: any) => ({
        person_id: m.person_id,
        name: m.person?.name ?? m.person_id,
        role: m.role ?? "member",
        ...(m.person?.being ? { being: m.person.being } : {}),
      }));
      return {
        circle: {
          id,
          address: `miadi-circle://${id}`,
          name: circle.name ?? null,
          intention: circle.intention ?? null,
          active: circle.active !== false,
          public: circle.is_public === true,
          episode: circle.episode_path ?? null,
          root: circle.episode_role === "main",
          facilitator: { id: circle.facilitator_id ?? null, name: circle.facilitator_name ?? null },
          page: circlePageOf(id),
        },
        you: { seat },
        members,
        state: ceremonies.length ? "listed" : "empty",
        ceremonies: page.slice,
        total: page.total,
        next_cursor: page.next_cursor,
        may: { open_ceremony: view?.can?.open_ceremony === true },
        not_shown: "A ceremony you may not read is not listed: Miadi shows a ceremony to its participants, the circle's members and facilitator, and an agent that sees the circle through a person it serves.",
      };
    }),
  );

  // ── get_ceremony ─────────────────────────────────────────────────────

  register(
    "get_ceremony",
    {
      title: "One ceremony",
      description:
        "One ceremony by its id: its type, intentions, when it opened and whether it is closed, its circle and members, the episode it serves, the other ceremonies of its circle you may read, how many turns, replies and diary entries it holds, and what you may do in it (speak a turn, reply under a turn, write in its diary). cursor_at_end is a cursor after the last contribution: give it to read_ceremony later to read only what came after.",
      inputSchema: { ceremony_id: z.string().min(1).describe("The ceremony's id or its address miadi-ceremony://<id>.") },
      annotations: deps.annotations.read,
    },
    wrap(async (args: { ceremony_id: string }, extra: Extra) => {
      const { person } = who(extra);
      const id = ceremonyIdOf(args.ceremony_id);
      if (!id) throw refuse("invalid_ref", "Name the ceremony by its id or miadi-ceremony://<id>.");
      const view = await ask(person.token, `/api/ceremony/${encodeURIComponent(id)}`, "ceremony");
      const c = view.ceremony ?? {};
      const items = itemsOf(view, receiptsFor(c.id ?? id));
      const count = (k: ContributionKind) => items.filter((i) => i.kind === k).length;
      const last = items.at(-1);
      const names: Record<string, string> = view.names ?? {};
      return {
        ceremony: {
          id: c.id ?? id,
          address: `miadi-ceremony://${c.id ?? id}`,
          type: c.type ?? null,
          direction: c.direction ?? null,
          intentions: Array.isArray(c.intentions) ? c.intentions : [],
          opened_at: c.timestamp ?? null,
          closed: view.closed === true,
          ...(view.closing ? { closing: { id: view.closing.id, at: view.closing.timestamp ?? null } } : {}),
          participants: (Array.isArray(c.participants) ? c.participants : []).map((p: string) => ({ id: p, name: names[p] ?? p })),
          ...(c.work_kind ? { work_kind: c.work_kind } : {}),
        },
        circle: view.circle
          ? { id: view.circle.id, address: `miadi-circle://${view.circle.id}`, name: view.circle.name ?? null, members: (view.circle.members ?? []).map((m: any) => ({ person_id: m.person_id, name: m.name ?? m.person_id, role: m.role ?? "member" })) }
          : null,
        episode: view.episode ? { folder: view.episode.episode_path ?? null, number: view.episode.episode_number ?? null } : null,
        subject: view.subject ?? null,
        other_ceremonies_of_circle: (Array.isArray(view.siblings) ? view.siblings : []).filter((s: any) => s.id !== (c.id ?? id)),
        you: view.me ?? null,
        may: mayOf(view),
        holds: { turns: count("turn"), replies: count("reply"), diary_entries: count("diary_entry"), last_at: last?.at ?? null },
        cursor_at_end: encodeCursor({ c: c.id ?? id, at: last?.at ?? "", id: last?.id ?? "" }),
        room: roomOf(c.id ?? id),
        read_with: "read_ceremony with this ceremony_id reads its turns, replies and diary entries oldest first, page by page.",
      };
    }),
  );

  // ── read_ceremony ────────────────────────────────────────────────────

  register(
    "read_ceremony",
    {
      title: "Read a ceremony's turns, replies and diary",
      description:
        "The contributions of one ceremony that you may read, oldest first: its turns (said in the circle), the replies under them, and its diary entries, each with its id, kind, author (human or agent), time and full text; a turn also with its witnesses, reactions and origin, a reply with the turn it answers, a diary entry with its type and phase. Paged: next_cursor marks where this page ended. Keep it and call again later with it to read only what came after, without duplicates. kinds narrows to turns, replies or diary entries; id returns one contribution.",
      inputSchema: {
        ceremony_id: z.string().min(1).describe("The ceremony's id or its address miadi-ceremony://<id>."),
        kinds: z.array(z.enum(CONTRIBUTION_KINDS)).min(1).max(3).optional().describe("Only these kinds: turn, reply, diary_entry (default all three)."),
        cursor: z.string().max(400).optional().describe("next_cursor of an earlier read of this ceremony, or get_ceremony's cursor_at_end."),
        limit: z.number().int().min(1).max(100).optional().describe("Contributions per page (default 25)."),
        id: z.string().max(200).optional().describe("One contribution's id: only that one is returned."),
      },
      annotations: deps.annotations.read,
    },
    wrap(async (args: { ceremony_id: string; kinds?: ContributionKind[]; cursor?: string; limit?: number; id?: string }, extra: Extra) => {
      const { person } = who(extra);
      const id = ceremonyIdOf(args.ceremony_id);
      if (!id) throw refuse("invalid_ref", "Name the ceremony by its id or miadi-ceremony://<id>.");
      let from: Position | null = null;
      if (args.cursor) {
        const c = decodeCursor(args.cursor);
        if (!c || typeof c.at !== "string" || typeof c.id !== "string" || typeof c.c !== "string") throw refuse("invalid_cursor", "This is not a cursor read_ceremony or get_ceremony gave. Call again without it.");
        if (c.c !== id) throw refuse("invalid_cursor", `This cursor was given for ceremony ${c.c}, not ${id}.`);
        from = { at: c.at, id: c.id };
      }
      const view = await ask(person.token, `/api/ceremony/${encodeURIComponent(id)}`, "ceremony");
      const ceremonyId: string = view.ceremony?.id ?? id;
      if (from && ceremonyId !== id) throw refuse("invalid_cursor", "Name the ceremony by the whole id the cursor was given for.");
      const all = itemsOf(view, receiptsFor(ceremonyId));
      if (args.id) {
        const one = all.find((i) => i.id === args.id);
        if (!one) throw refuse("not_found", `No contribution ${args.id} in ceremony ${ceremonyId} that you may read.`);
        return { ceremony: { id: ceremonyId, address: `miadi-ceremony://${ceremonyId}`, closed: view.closed === true }, contribution: one, room: roomOf(ceremonyId) };
      }
      const kinds = new Set<ContributionKind>(args.kinds ?? CONTRIBUTION_KINDS);
      const limit = limitOf(args.limit, 25, 100);
      const pending = all.filter((i) => kinds.has(i.kind) && (!from || after(i, from)));
      const items = pending.slice(0, limit);
      const end = items.at(-1) ?? from ?? { at: "", id: "" };
      return {
        ceremony: { id: ceremonyId, address: `miadi-ceremony://${ceremonyId}`, closed: view.closed === true },
        state: items.length ? "read" : from ? "nothing_new" : "empty",
        items,
        has_more: pending.length > items.length,
        next_cursor: encodeCursor({ c: ceremonyId, at: end.at, id: end.id }),
        may: mayOf(view),
        room: roomOf(ceremonyId),
        note: "A cursor marks a time and an id: a contribution written later comes after it. An edit to a contribution already read is not shown again.",
      };
    }),
  );

  // ── contribute_to_ceremony ───────────────────────────────────────────

  register(
    "contribute_to_ceremony",
    {
      title: "Speak, reply or write the diary in a ceremony",
      description:
        "Writes one contribution, in your name, to the one ceremony you name by its whole id: a turn (said in the circle and shown in the ceremony's room), a reply under one of its turns, or an entry in its diary (with its entry type). Miadi decides with your seat and permissions, as on its own pages: a turn and a reply need a seat in the circle and an open ceremony. The answer reads the contribution back from the ceremony, with who it is attributed to: you, the client you came through and the agent you name. The same idempotency_key returns the first contribution instead of writing it twice. A refusal writes nothing anywhere: no episode comment, no connector record. Write only on the person's own request to speak there.",
      inputSchema: {
        ceremony_id: z.string().min(1).describe("The ceremony's whole id or miadi-ceremony://<id>, from list_circle_ceremonies or get_ceremony."),
        kind: z.enum(CONTRIBUTION_KINDS).describe("turn, reply or diary_entry. A diary entry is not a turn: it is read in the ceremony's diary."),
        text: z.string().min(1).max(20000).describe("What is said or written, verbatim."),
        idempotency_key: z.string().min(1).max(200).describe("Your key for this contribution. Repeating it returns the first one; a different contribution needs a new key."),
        title: z.string().max(100).optional().describe("A turn's title (default: <your name> speaks). The client you came through is added to it."),
        reply_to: z.string().max(200).optional().describe("For a reply: the id of the turn it answers (read_ceremony gives it)."),
        entry_type: z.enum(DIARY_ENTRY_TYPES).optional().describe("For a diary entry, required: intention, observation, hypothesis, data, synthesis, action, reflection or learning."),
        phase: z.enum(DIARY_PHASES).optional().describe(`For a diary entry: the ceremony's phase (default ${DEFAULT_DIARY_PHASE}).`),
        circle_id: z.string().max(200).optional().describe("The circle you expect the ceremony to be in. Named, a ceremony of another circle is refused."),
        episode: z.string().max(300).optional().describe("The episode you expect the ceremony to serve. Named, a ceremony of another episode is refused."),
        agent: z.string().max(80).optional().describe("The agent writing on your behalf, as you name it (Iggy, Mia…). Recorded as declared by the client, not verified; the speaker on record stays you."),
      },
      annotations: deps.annotations.write,
    },
    wrap(async (a: {
      ceremony_id: string;
      kind: ContributionKind;
      text: string;
      idempotency_key: string;
      title?: string;
      reply_to?: string;
      entry_type?: (typeof DIARY_ENTRY_TYPES)[number];
      phase?: (typeof DIARY_PHASES)[number];
      circle_id?: string;
      episode?: string;
      agent?: string;
    }, extra: Extra) => {
      const { person, auth } = who(extra);
      deps.requireContribute(auth);
      const id = ceremonyIdOf(a.ceremony_id);
      if (!id) throw refuse("invalid_ref", "Name the ceremony by its whole id or miadi-ceremony://<id>.");
      const text = a.text.trim();
      if (!text) throw refuse("invalid", "text is empty.");
      if (a.kind === "reply" && !a.reply_to) throw refuse("invalid", "A reply names the turn it answers in reply_to.");
      if (a.kind !== "reply" && a.reply_to) throw refuse("invalid", "reply_to is for a reply only.");
      if (a.kind === "diary_entry" && !a.entry_type) throw refuse("invalid", `A diary entry names its entry_type: ${DIARY_ENTRY_TYPES.join(", ")}.`);
      if (a.kind !== "diary_entry" && (a.entry_type || a.phase)) throw refuse("invalid", "entry_type and phase are for a diary entry only.");
      if (a.kind !== "turn" && a.title) throw refuse("invalid", "title is for a turn only.");
      const agent = a.agent?.replace(/[\r\n\t]+/g, " ").trim() || null;
      const client = deps.clientOf(auth);
      const clientLabel = client.client_name ?? (client.client_id === "direct" ? "the Miadi connector" : client.client_id);
      const phase = a.phase ?? DEFAULT_DIARY_PHASE;

      const key = sha(`${person.id}\u0000${a.idempotency_key}`);
      const fingerprint = sha(JSON.stringify({ id, kind: a.kind, text, title: a.title ?? null, reply_to: a.reply_to ?? null, entry_type: a.entry_type ?? null, phase: a.kind === "diary_entry" ? phase : null }));
      const prior = receipts.read().by_key[key];
      if (prior && prior.fingerprint !== fingerprint) {
        throw refuse("idempotency_conflict", "This idempotency_key already wrote a different contribution. Use a new key for a new contribution.", {
          ceremony_id: prior.ceremony_id,
          kind: prior.kind,
          ...(prior.native_id ? { id: prior.native_id } : {}),
        });
      }

      const view = await ask(person.token, `/api/ceremony/${encodeURIComponent(id)}`, "ceremony");
      const ceremony = view.ceremony ?? {};
      if (ceremony.id !== id) throw refuse("ambiguous_target", `A contribution names its ceremony by the whole id. Did you mean ${ceremony.id}? Name it whole.`, { ceremony_id: ceremony.id });
      const answer = (item: ContributionItem, repeated: boolean, receipt: ContributionReceipt) => ({
        written: !repeated,
        ...(repeated ? { repeated: true, note: "This key already wrote this contribution. It is returned as it stands; nothing new was written." } : {}),
        contribution: item,
        target: {
          ceremony_id: id,
          address: `miadi-ceremony://${id}`,
          circle: view.circle ? { id: view.circle.id, address: `miadi-circle://${view.circle.id}`, name: view.circle.name ?? null } : null,
          episode: view.episode ? { folder: view.episode.episode_path ?? null, number: view.episode.episode_number ?? null } : null,
        },
        attribution: {
          speaker_on_record: { person_id: person.id, name: person.name },
          on_authority_of: { person_id: person.id, name: person.name, seat: person.serves?.length ? "an agent's own seat, serving the persons it names" : "the person's own seat" },
          client: receipt.client,
          agent: receipt.agent ? { name: receipt.agent, declared_by: "the client", verified: false } : null,
        },
        written_where: a.kind === "diary_entry" ? "the ceremony's diary" : a.kind === "reply" ? "the ceremony, under the turn it answers" : "the ceremony, as a turn of the circle",
        not_written: "No episode comment and no connector record were written.",
        room: roomOf(id),
        read_with: { tool: "read_ceremony", ceremony_id: id, id: item.id },
      });
      /** This speaker's contributions of this kind with exactly these words. */
      const sameWords = (items: ContributionItem[]) => items.filter((i) => i.kind === a.kind && i.actor.id === person.id && i.text === text);
      const findBack = async (nativeId: string) => {
        const back = await ask(person.token, `/api/ceremony/${encodeURIComponent(id)}`, "ceremony");
        return itemsOf(back, receiptsFor(id)).find((i) => i.id === nativeId) ?? null;
      };

      // The same key, the same contribution: what it wrote, or what an interrupted write left in the ceremony.
      if (prior) {
        let nativeId = prior.native_id;
        if (!nativeId) {
          // Compared by ids, not by clocks: the wheel's host keeps its own time.
          const before = new Set(prior.preexisting ?? []);
          const landed = sameWords(itemsOf(view)).find((i) => !before.has(i.id));
          if (landed) {
            nativeId = landed.id;
            receipts.update((s) => {
              s.by_key[key] = { ...prior, native_id: landed.id, at: landed.at };
            });
          }
        }
        if (nativeId) {
          const item = itemsOf(view, receiptsFor(id)).find((i) => i.id === nativeId);
          if (!item) throw refuse("not_found", `This key wrote ${nativeId}, which the ceremony no longer shows you.`);
          return answer(item, true, receipts.read().by_key[key] ?? prior);
        }
      }

      if (a.circle_id !== undefined) {
        const expected = circleIdOf(a.circle_id);
        if (!expected || expected !== ceremony.circle_id) throw refuse("wrong_parent", `Ceremony ${id} is not in circle ${a.circle_id}. Nothing was written.`, { circle_id: ceremony.circle_id ?? null });
      }
      if (a.episode !== undefined) {
        if (!view.episode || !namesEpisode(a.episode, view.episode)) {
          throw refuse("wrong_parent", `Ceremony ${id} does not serve ${a.episode}. Nothing was written.`, { episode: view.episode ? { folder: view.episode.episode_path ?? null, number: view.episode.episode_number ?? null } : null });
        }
      }
      const may = mayOf(view);
      const seated = view.me?.member === true || view.me?.facilitator === true;
      if (view.closed === true && a.kind !== "diary_entry") throw refuse("closed", "The ceremony is closed: no turn or reply is said in it. Nothing was written.");
      if (a.kind === "turn" && !may.speak) throw refuse("forbidden", seated ? "Your role does not carry create_beats: you may not speak here. Nothing was written." : "Only those seated in the circle speak in its ceremony. Nothing was written.");
      if (a.kind === "reply" && !may.reply) throw refuse("forbidden", seated ? "Your role does not carry create_beats: you may not reply here. Nothing was written." : "Only those seated in the circle reply in its ceremony. Nothing was written.");
      if (a.kind === "diary_entry" && !may.write_diary) throw refuse("forbidden", seated ? "Your role does not carry create_beats: you may not write in this diary. Nothing was written." : "Only those seated in the circle write in its ceremony's diary. Nothing was written.");
      if (a.kind === "reply") {
        const turn = itemsOf(view).find((i) => i.id === a.reply_to);
        if (!turn) throw refuse("not_found", `No turn ${a.reply_to} in ceremony ${id}. Nothing was written.`);
        if (turn.kind !== "turn") throw refuse("invalid", `${a.reply_to} is a ${turn.kind.replace("_", " ")}: a reply answers a turn. Nothing was written.`);
      }

      const started: ContributionReceipt = {
        person_id: person.id,
        ceremony_id: id,
        kind: a.kind,
        fingerprint,
        started_at: new Date().toISOString(),
        preexisting: sameWords(itemsOf(view)).map((i) => i.id),
        client,
        agent,
      };
      receipts.update((s) => {
        s.by_key[key] = started;
      });
      let nativeId: string | null = null;
      try {
        if (a.kind === "turn") {
          const via = ` · via ${clientLabel}${agent ? ` (${agent})` : ""}`;
          const head = a.title?.trim() || `${person.name} speaks`;
          const written: any = await miadi.post(person.token, `/api/ceremony/${encodeURIComponent(id)}/turns`, { said: text, title: `${head.slice(0, Math.max(1, 120 - via.length))}${via}` });
          nativeId = str(written?.turn?.id);
        } else if (a.kind === "reply") {
          const written: any = await miadi.post(person.token, `/api/ceremony/${encodeURIComponent(id)}/turns/${encodeURIComponent(a.reply_to!)}/respond`, { stance: "reply", note: text });
          nativeId = str(written?.response?.id);
        } else {
          const tags = [`via:${clientLabel}`, ...(agent ? [`agent:${agent}`] : [])];
          const written: any = await miadi.post(person.token, `/api/ceremony/${encodeURIComponent(id)}/diary`, { phase, entryType: a.entry_type, content: text, tags });
          nativeId = str(written?.entry?.id);
        }
      } catch (error) {
        // A refusal wrote nothing: the key is free for the corrected call. A write that did not answer stays pending, so a retry looks for it first.
        if (error instanceof MiadiError && error.status >= 400) {
          receipts.update((s) => {
            delete s.by_key[key];
          });
        }
        throw refusalOf(error, "ceremony");
      }
      if (!nativeId) throw refuse("failed", "Miadi answered the write without the contribution's id. A retry with the same key looks for it before writing again.");
      receipts.update((s) => {
        s.by_key[key] = { ...started, native_id: nativeId!, at: new Date().toISOString() };
      });
      const item = await findBack(nativeId);
      const receipt = receipts.read().by_key[key]!;
      if (!item) {
        return {
          ...answer({ kind: a.kind, id: nativeId, at: receipt.at!, actor: { id: person.id, name: person.name, being: null }, text }, false, receipt),
          read_back: { found: false, note: "Miadi took the write and gave its id, but the ceremony did not list it when read back. read_ceremony with this id reads it again." },
        };
      }
      return { ...answer(item, false, receipt), read_back: { found: true } };
    }),
  );
}
