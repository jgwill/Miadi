/**
 * Conversations with the circles' memory, as Miadi asks them for a person.
 *
 * The wheel keeps the conversation (`wheel().memory.conversations`,
 * jgwill/medicine-wheel#174): a reply is asked with its earlier turns, which the
 * wheel places before the prompt, and every host reads the same conversations.
 * Miadi keeps what is its own: who may reach which ceremonies (each turn's reach
 * is computed from the one who asks it), who may read or continue a
 * conversation, the prompt the question is placed in (lib/memory-prompt.ts), and
 * one trace per turn in a tracing session named by the conversation.
 *
 * Rules held here (review 1, .mia/memory-conversations-261107/):
 * - A conversation belongs to a person. A legacy shared token asks once and
 *   keeps nothing.
 * - A conversation shared nowhere is read and continued by its holder only. One
 *   shared in a ceremony is read by whoever may read that ceremony; who replies
 *   in it is lib/memory-reply-rule.ts.
 * - A quote from a circle the reader does not sit in shows that circle's name
 *   only. The answers stay whole (Q1, Guillaume 2026-11-07).
 * - A conversation is continued where it was opened, or in the ceremony it is
 *   shared in, with the reach it was opened with.
 *
 * - What was said with a companion in a ceremony the asker reaches is read as its turns and
 *   diary are (lib/ceremony-exchange.ts, jgwill/Miadi#1197). The exchange is kept in the
 *   episode, not on the wheel, so the words the question touches are placed in the prompt and
 *   kept with the turn (`metadata.exchange`), under the same quote rule. A take is a
 *   recording: only an asker who may write is answered from it.
 *
 * jgwill/Miadi#690
 */

import { circleFromNode, membersOf } from "@medicine-wheel/community-identity";
import type { ConverseResult, MemoryConversation, MemoryConversationSummary, MemoryConversationTurn, MemorySource as WheelSource } from "@medicine-wheel/memory";
import { may, type Identity } from "@/lib/identity";
import { ceremonyReader } from "@/lib/ceremony-access";
import { ceremonyHeadline } from "@/lib/ceremony-view";
import { exchangeForPrompt, matchExchanges } from "@/lib/ceremony-exchange";
import { renderMemoryPrompt } from "@/lib/memory-prompt";
import { LanguageRefusal, promptLanguage, type AnswerLanguage } from "@/lib/memory-language";
import { REPLY_SHARED_PERMISSION, replyRight } from "@/lib/memory-reply-rule";
import { tracingPage, traceMemoryAsk } from "@/lib/memory-prompt-store";
import { wheel } from "@/lib/wheel";

type Wheel = ReturnType<typeof wheel>;
export type Ceremony = Awaited<ReturnType<Wheel["ceremonies"]["list"]>>["items"][number];
type Circle = NonNullable<ReturnType<typeof circleFromNode>>;

/** Where a conversation is asked from. */
export type Place =
  | { kind: "ceremony"; ceremony: Ceremony }
  | { kind: "home" }
  | { kind: "desk"; episode: string };

/** The wheel reference a place opens conversations from. */
export function openedFromOf(place: Place): string | null {
  if (place.kind === "ceremony") return place.ceremony.id;
  if (place.kind === "desk") return `chronicle:${place.episode}`;
  return null;
}

/** A refusal with its HTTP status. */
export class ConversationRefusal extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** The person a conversation is held by, or null for a legacy shared token (it keeps nothing). */
export function holderOf(identity: Identity): { id: string; name: string } | null {
  if (identity.system || identity.person.id.startsWith("system:")) return null;
  return { id: identity.person.id, name: identity.person.name };
}

/** The circles on the wheel, by id. */
export async function circlesById(): Promise<Map<string, Circle>> {
  const nodes = await wheel().nodes.list({ type: "circle", limit: "all" });
  return new Map(nodes.items.map(circleFromNode).filter((c): c is Circle => c !== null).map((c) => [c.id, c]));
}

/**
 * The conversation a person continues here, or the reason they may not. A
 * conversation is continued where it was opened, or in the ceremony it is
 * shared in.
 */
export async function conversationToContinue(identity: Identity, id: string, place: Place): Promise<MemoryConversation> {
  const me = holderOf(identity);
  if (!me) throw new ConversationRefusal(403, "Sign in as a person to continue a conversation.");
  const c = await wheel().memory.conversations.get(id);
  if (!c) throw new ConversationRefusal(404, "This conversation is no longer there.");
  const here = openedFromOf(place);
  const sharedHere = place.kind === "ceremony" && c.shared_in === place.ceremony.id;
  if (c.opened_from !== here && !sharedHere) throw new ConversationRefusal(409, "This conversation is continued where it was opened.");
  if (c.held_by !== me.id && !sharedHere) throw new ConversationRefusal(403, "Only the one who holds this conversation continues it.");
  const can = await canOf(identity, c, hereOf(place));
  if (!can.reply) throw new ConversationRefusal(403, can.reply_refused ?? "You may read this conversation, not reply in it.");
  return c;
}

/** How far a conversation reaches, as it was opened: the reach is fixed for its whole life. */
export const reachKindOf = (c: MemoryConversation | null, asked: string): string =>
  (typeof c?.metadata?.reach_kind === "string" ? c.metadata.reach_kind : null) ?? asked;

export interface AskArgs {
  identity: Identity;
  place: Place;
  /** The person's words; empty with `retryOf`, which asks the latest question again. */
  question: string;
  conversation: MemoryConversation | null;
  retryOf?: string | null;
  /** The ceremonies this asker may reach, already resolved by the door. */
  reach: Ceremony[];
  reachKind: string;
  circles: Map<string, Circle>;
  /** The prompt the question is placed in, and where it came from. */
  template: { text: string; name: string; version: number | null; source: "provider" | "built-in" | "edited" };
  /** The language the answer is written in (lib/memory-language.ts, jgwill/Miadi#1013). */
  language: AnswerLanguage;
  traceName: string;
  tags: string[];
  limit: number;
  /** The asker may write, so a person's takes with a companion are read too (`mayWrite`). */
  readsTakes?: boolean;
  /** On a new conversation: what else the door keeps about its reach (the circles it was narrowed to). */
  metadata?: Record<string, unknown>;
}

/** A source as Miadi shows it, with the quote hidden from a reader who does not sit in its circle. */
export interface ViewSource {
  id: string;
  kind: string;
  speaker: string;
  speaker_kind: "person" | "agent" | "wheel" | null;
  content: string;
  created_at: string | null;
  provider: string;
  ceremony: { id: string; title: string; timestamp: string } | null;
  circle: { id: string; name: string; direction: string } | null;
  /** The reader does not sit in this circle: its name is shown, never the quote. */
  hidden?: boolean;
}

/**
 * A turn as a reader receives it: never the wheel's own sources (they carry
 * every quote in full), and the prompt only for the one who asked it (it names
 * their circles).
 */
export interface ViewTurn extends Omit<MemoryConversationTurn, "sources" | "prompt"> {
  prompt?: string;
  view: { sources: ViewSource[]; reach_kind: string | null; circles: { id: string; name: string }[]; prompt: { name: string; version: number | null; source: string } | null; language: string | null };
}

export interface ConversationView extends Omit<MemoryConversation, "turns" | "metadata"> {
  metadata?: Record<string, unknown>;
  turns: ViewTurn[];
  can: Can;
  /** The circles every answer drew on, for the share unfold. */
  drew_on: { id: string; name: string }[];
  /** The tracing session of the conversation, for admins. */
  session_url?: string | null;
  shared_ceremony?: { id: string; title: string } | null;
}

export interface Can {
  reply: boolean;
  /** Why the reader may not reply, when they may not. */
  reply_refused?: string;
  rename: boolean;
  share: boolean;
  remove: boolean;
}

/** Where a conversation is continued: where it was opened, or the ceremony it is shared in. */
export function continuedHere(c: Pick<MemoryConversation, "opened_from" | "shared_in">, here: { opened_from: string | null; ceremony?: string } | null): boolean {
  if (!here) return true;
  return c.opened_from === here.opened_from || (!!here.ceremony && c.shared_in === here.ceremony);
}

/** Whether this person facilitates the circle of a ceremony: its facilitator, or a member seated as one. */
async function facilitatesCeremony(personId: string, ceremonyId: string): Promise<boolean> {
  const ceremony = await wheel().ceremonies.get(ceremonyId);
  if (!ceremony?.circle_id) return false;
  const [node, edges] = await Promise.all([wheel().nodes.get(ceremony.circle_id), wheel().edges.list({ limit: "all" })]);
  const circle = node ? circleFromNode(node) : null;
  return circle?.facilitator_id === personId || membersOf(ceremony.circle_id, edges.items).some((m) => m.person_id === personId && m.role === "facilitator");
}

/**
 * What the reader may do with a conversation, read from `here` (the place the
 * reader is in; null when the caller names none). `memo` spares a list from
 * reading the same ceremony's circle once per row.
 */
export async function canOf(identity: Identity, c: Pick<MemoryConversation, "held_by" | "shared_in" | "opened_from">, here: { opened_from: string | null; ceremony?: string } | null = null, memo?: Map<string, Promise<boolean>>): Promise<Can> {
  const me = holderOf(identity);
  const holds = !!me && c.held_by === me.id;
  const [asks, repliesShared] = await Promise.all([may(identity, "ask_memory"), may(identity, REPLY_SHARED_PERMISSION)]);
  // Only read the circle when nothing else already decides it.
  let facilitates = false;
  if (me && c.shared_in && !holds && !asks && !repliesShared) {
    const known = memo?.get(c.shared_in) ?? facilitatesCeremony(me.id, c.shared_in);
    memo?.set(c.shared_in, known);
    facilitates = await known;
  }
  const right = replyRight({ person: !!me, holds, shared: !!c.shared_in, placed: continuedHere(c, here), facilitates, asks, repliesShared });
  return { reply: right.reply, ...(right.refused ? { reply_refused: right.refused } : {}), rename: holds, share: holds, remove: holds };
}

/** Each source of a turn as the reader sees it. */
export async function viewTurn(
  turn: MemoryConversationTurn,
  opts: { ceremonies: Map<string, Ceremony>; circles: Map<string, Circle>; seated: (c: Ceremony) => Promise<boolean>; reader: string | null },
): Promise<ViewTurn> {
  // The one who asked a turn reached its sources; anyone else sees a quote only from a circle they sit in.
  const asker = opts.reader !== null && opts.reader === turn.asked_by;
  const kept = (turn.metadata ?? {}).exchange;
  const all: WheelSource[] = [...turn.sources, ...(Array.isArray(kept) ? (kept as WheelSource[]) : [])];
  const sources = await Promise.all(
    all.map(async (s: WheelSource): Promise<ViewSource> => {
      const c = s.ceremony_id ? opts.ceremonies.get(s.ceremony_id) : undefined;
      const circle = c?.circle_id ? opts.circles.get(c.circle_id) : undefined;
      const hidden = !asker && (!c || !(await opts.seated(c)));
      return {
        // A hidden quote keeps its circle's name and nothing that names the record.
        id: hidden ? `hidden:${s.provider}:${circle?.id ?? "none"}:${all.indexOf(s)}` : `${s.provider}:${s.wheel_id}`,
        kind: s.wheel_kind,
        speaker: hidden ? "" : (s.speaker_name ?? s.speaker ?? ""),
        speaker_kind: hidden ? null : (s.speaker_kind ?? null),
        content: hidden ? "" : s.excerpt,
        created_at: hidden ? null : (s.at ?? null),
        provider: s.provider,
        ceremony: c && !hidden ? { id: c.id, title: ceremonyHeadline(c).title, timestamp: c.timestamp } : null,
        circle: circle ? { id: circle.id, name: circle.name, direction: circle.direction ?? "east" } : null,
        ...(hidden ? { hidden: true } : {}),
      };
    }),
  );
  const meta = (turn.metadata ?? {}) as { reach?: { kind?: string; circles?: string[] }; prompt?: { name: string; version: number | null; source: string }; language?: { tag?: string } };
  const circles = (meta.reach?.circles ?? []).map((id) => ({ id, name: opts.circles.get(id)?.name ?? id }));
  const { sources: _sources, prompt, metadata, ...rest } = turn;
  // The kept words of an exchange are quotes: they reach the reader as sources only, under the rule above.
  const { exchange: _exchange, ...told } = (metadata ?? {}) as Record<string, unknown>;
  return { ...rest, ...(metadata ? { metadata: told } : {}), ...(asker && prompt ? { prompt } : {}), view: { sources, reach_kind: meta.reach?.kind ?? null, circles, prompt: meta.prompt ?? null, language: typeof meta.language?.tag === "string" ? meta.language.tag : null } };
}

/** A conversation as the reader sees it, from `here` when the reader names the place they read it in. */
export async function viewConversation(identity: Identity, c: MemoryConversation, here: { opened_from: string | null; ceremony?: string } | null = null): Promise<ConversationView> {
  const [ceremonies, circles, admin] = await Promise.all([wheel().ceremonies.list({ limit: "all" }), circlesById(), may(identity, "manage_people")]);
  const byId = new Map(ceremonies.items.map((x) => [x.id, x]));
  const me = holderOf(identity);
  const seated = ceremonyReader(identity, { seatOnly: true });
  const turns = await Promise.all(c.turns.map((t) => viewTurn(t, { ceremonies: byId, circles, seated, reader: me?.id ?? null })));
  const drew = new Map<string, string>();
  for (const t of turns) for (const k of t.view.circles) drew.set(k.id, k.name);
  const shared = c.shared_in ? byId.get(c.shared_in) : undefined;
  return {
    ...c,
    turns,
    can: await canOf(identity, c, here),
    drew_on: [...drew].map(([id, name]) => ({ id, name })),
    ...(admin ? { session_url: await tracingPage("session", c.id) } : {}),
    shared_ceremony: shared ? { id: shared.id, title: ceremonyHeadline(shared).title } : null,
  };
}

/** May this reader read this conversation at all? */
export async function mayRead(identity: Identity, c: Pick<MemoryConversation, "held_by" | "shared_in">): Promise<boolean> {
  const me = holderOf(identity);
  if (me && c.held_by === me.id) return true;
  if (!c.shared_in) return false;
  const ceremony = await wheel().ceremonies.get(c.shared_in);
  return !!ceremony && (await ceremonyReader(identity)(ceremony));
}

/**
 * Ask the memory for a person: in a conversation (a new one, or a reply), with
 * the prompt, a trace, and the turn as the asker sees it. A legacy shared token
 * asks once and keeps nothing.
 */
export async function askAndKeep(a: AskArgs) {
  const startedAt = new Date();
  const me = holderOf(a.identity);
  const held = new Map(a.reach.map((c) => [c.id, c]));
  const reachedCircles = [...new Set(a.reach.map((c) => c.circle_id).filter((id): id is string => !!id && a.circles.has(id)))];

  let question = a.question.trim();
  if (a.retryOf) {
    const original = a.conversation?.turns.find((t) => t.id === a.retryOf);
    if (!original) throw new ConversationRefusal(409, "Only the latest question can be asked again.");
    question = original.question;
  }
  if (!question) throw new ConversationRefusal(400, "Ask a question.");

  const exchange = matchExchanges(question, a.reach, { takes: a.readsTakes === true });
  const prompt = `${renderMemoryPrompt(a.template.text, {
    question,
    person: a.identity.person.name,
    circles: reachedCircles.length,
    ceremonies: a.reach.length,
    circle_names: reachedCircles.map((id) => a.circles.get(id)!.name),
    language: promptLanguage(a.language),
  })}${exchangeForPrompt(exchange, (id) => { const c = held.get(id); return c ? ceremonyHeadline(c).title : "a ceremony"; })}`;
  const languageMeta = { tag: a.language.tag, source: a.language.source };
  const promptMeta = { name: a.template.name, version: a.template.source === "edited" ? null : a.template.version, source: a.template.source };
  const scope = { ceremonies: [...held.keys()] };

  let kept: ConverseResult | null = null;
  let answer;
  if (me) {
    kept = await wheel().memory.conversations.converse({
      ...(a.conversation ? { conversation: a.conversation.id } : {}),
      ...(a.retryOf ? { retry_of: a.retryOf } : { question }),
      prompt,
      scope,
      asked_by: me.id,
      asked_by_name: me.name,
      reasoning_level: "low",
      limit: a.limit,
      ...(a.conversation ? {} : { opened_from: openedFromOf(a.place), metadata: { ...(a.metadata ?? {}), reach_kind: a.reachKind, host: "miadi", place: a.place.kind } }),
      turn_metadata: { reach: { kind: a.reachKind, circles: reachedCircles, ceremonies: a.reach.length }, prompt: promptMeta, language: languageMeta, ...(exchange.length ? { exchange } : {}) },
    });
    answer = kept.answer;
  } else {
    answer = await wheel().memory.ask({ question, prompt, scope, reasoning_level: "low", limit: a.limit });
  }

  const sessionId = kept?.conversation.id;
  const trace = answer.mode === "empty" ? null : await traceMemoryAsk({
    name: a.traceName,
    input: { question, prompt, reach: { kind: a.reachKind, circles: reachedCircles.length, ceremonies: a.reach.length }, ...(a.conversation ? { earlier_turns: a.conversation.turns.length } : {}), ...(a.retryOf ? { retry_of: a.retryOf } : {}) },
    output: { mode: answer.mode, answer: answer.answer ?? null, note: answer.note ?? null, sources: [...answer.sources, ...exchange].map((s) => `${s.provider}:${s.wheel_id}`) },
    metadata: { template: a.template.source === "edited" ? "edited for this ask" : a.template.source === "provider" ? `${a.template.name} v${a.template.version}` : "built-in", prompted: answer.prompted === true, provider: answer.provider, place: a.place.kind, language: a.language.tag, language_source: a.language.source },
    userId: a.identity.person.id,
    ...(sessionId ? { sessionId } : {}),
    tags: [...a.tags, ...(sessionId ? ["memory-conversation"] : [])],
    ...(a.template.source === "provider" && a.template.version !== null ? { prompt: { name: a.template.name, version: a.template.version } } : {}),
    startedAt,
    endedAt: new Date(),
  });
  const admin = await may(a.identity, "manage_people");

  const seated = ceremonyReader(a.identity, { seatOnly: true });
  const turn = kept ? await viewTurn(kept.turn, { ceremonies: held, circles: a.circles, seated, reader: me?.id ?? null }) : null;
  const sources: ViewSource[] = turn
    ? turn.view.sources
    : [...answer.sources, ...(answer.mode === "empty" ? [] : exchange)].map((s) => {
        const c = s.ceremony_id ? held.get(s.ceremony_id) : undefined;
        const circle = c?.circle_id ? a.circles.get(c.circle_id) : undefined;
        return {
          id: `${s.provider}:${s.wheel_id}`, kind: s.wheel_kind, speaker: s.speaker_name ?? s.speaker ?? "", speaker_kind: s.speaker_kind ?? null,
          content: s.excerpt, created_at: s.at ?? null, provider: s.provider,
          ceremony: c ? { id: c.id, title: ceremonyHeadline(c).title, timestamp: c.timestamp } : null,
          circle: circle ? { id: circle.id, name: circle.name, direction: circle.direction ?? "east" } : null,
        };
      });

  return {
    mode: answer.mode,
    answer: answer.answer ?? null,
    note: answer.note ?? null,
    scope: a.reachKind,
    reached: a.reach.length,
    circles: reachedCircles.length,
    sources,
    prompt: { name: a.template.name, version: promptMeta.version, source: a.template.source, prompted: answer.prompted === true, text: prompt },
    language: { tag: a.language.tag, name: a.language.name, native: a.language.native, source: a.language.source },
    ...(trace ? { trace: { id: trace.traceId, ...(admin ? { url: await tracingPage("trace", trace.traceId) } : {}) } } : {}),
    ...(kept && turn
      ? {
          conversation: { ...kept.conversation, can: await canOf(a.identity, kept.conversation, hereOf(a.place)) } as MemoryConversationSummary & { can: Can },
          turn,
          ...(admin && sessionId ? { session_url: await tracingPage("session", sessionId) } : {}),
        }
      : {}),
  };
}

/** The place as `canOf` reads it. */
export function hereOf(place: Place): { opened_from: string | null; ceremony?: string } {
  return { opened_from: openedFromOf(place), ...(place.kind === "ceremony" ? { ceremony: place.ceremony.id } : {}) };
}

/** A refusal, or a wheel failure, as the door answers it. */
export function refusalOf(error: unknown): { status: number; error: string } | null {
  if (error instanceof ConversationRefusal || error instanceof LanguageRefusal) return { status: error.status, error: error.message };
  const e = error as { status?: number; body?: string; message?: string };
  // The wheel's own refusals (403 holder only, 404, 409 retry or unshare first) carry its words in the body.
  if (typeof e?.status === "number" && e.status >= 400 && e.status < 500) {
    let words = e.message ?? "Refused";
    try {
      const parsed = JSON.parse(e.body ?? "");
      if (typeof parsed?.error === "string") words = parsed.error;
    } catch {
      /* the client's own message stands */
    }
    return { status: e.status, error: words };
  }
  return null;
}
