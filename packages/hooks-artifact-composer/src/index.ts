/**
 * @miadi/hooks-artifact-composer — the audience subscribes to the page,
 * not the other way around.
 *
 * STUB (0.1.0): this package publishes the CONTRACT and a working in-memory
 * skeleton. The wiring — a StreamPublisher registered on
 * @miadi/hooks-gateway's fan-out seam — follows in the wake-not-build wave.
 *
 * Born from two chronicle episodes:
 *  - miadichronicle://090 (Networking Ceremonies, branch
 *    2-event-streaming-pub-sub/2-1-miadi-hooks-pub-sub): events stream
 *    between relations WITH accountability — every subscriber is a named
 *    relation with obligations, never a wiretap.
 *  - miadichronicle://311 (écoute factorisation logiciels): observability is
 *    the Stewardship of Knowledge — tracking every input and output so the
 *    lineage of the work is preserved for whoever comes next.
 *
 * The desire, in William's words (2026-08-05): "publish the next stub that
 * goes with hooks-core to compose events with artefact … for audience to
 * subscribe." An artifact stops being a snapshot and becomes a
 * subscription: an event arrives, the section it feeds recomposes, the page
 * republishes — and every rendered section carries the ids of the envelopes
 * it was composed from, so the audience sees not just the page but its
 * provenance trail.
 *
 * Zero runtime dependencies, by house law: what a phone can install, a
 * phone can run.
 */

/** The slice of a hooks-core HookEventEnvelope this package relies on.
 *  Declared structurally rather than imported so the stub stays
 *  zero-dependency; the fields match @miadi/hooks-core's envelope
 *  (schema_version "miadi.hooks.v1") and are validated structurally. */
export interface ComposableEvent {
  schema_version: string;
  id: string;
  idempotency_key: string;
  session_id: string;
  canonical_event: string;
  captured_at: string;
  captured_by: string;
  trace_id?: string;
  payload?: unknown;
}

/** What a subscription names: which events feed which section of which
 *  artifact — a named relation, not a wiretap. */
export interface ComposerSubscription {
  /** The artifact this subscription feeds (a path or artifact URL). */
  artifact: string;
  /** The section within the artifact this subscription recomposes. */
  section: string;
  /** Canonical event names this section listens for (e.g. "tool.after",
   *  "session.start"); empty means all. */
  events: readonly string[];
  /** Optional filters — ceremony, episode, trace. Absent means unfiltered,
   *  and absent is stated, never guessed. */
  filter?: {
    ceremonyId?: string;
    episodeRef?: string;
    traceId?: string;
  };
  /** The named relation subscribing — who is accountable for what this
   *  composition says. Required: an unattributed composition is a
   *  wiretap wearing a page's clothes. */
  subscriber: string;
}

/** One recomposed section, carrying its own provenance. */
export interface ComposedSection {
  artifact: string;
  section: string;
  /** The envelope ids this composition was made from — the provenance
   *  trail the audience can walk. */
  composedFrom: readonly string[];
  /** When this composition happened (stamped by the composer, honestly). */
  composedAt: string;
  /** The composed content (renderer-agnostic; adapters render). */
  content: string;
}

export type SectionRenderer = (
  events: readonly ComposableEvent[],
  subscription: ComposerSubscription,
) => string;

export interface Composer {
  /** Register a subscription with its renderer. */
  subscribe(subscription: ComposerSubscription, render: SectionRenderer): void;
  /** Receive one event — the StreamPublisher seam calls this. */
  receive(event: ComposableEvent): void;
  /** Compose every section whose inputs changed since last compose. */
  compose(): ComposedSection[];
  /** Every event held, per subscription key — for inspection, never mutation. */
  held(): ReadonlyMap<string, readonly ComposableEvent[]>;
}

function subscriptionKey(s: ComposerSubscription): string {
  return `${s.artifact}#${s.section}`;
}

function matches(e: ComposableEvent, s: ComposerSubscription): boolean {
  if (s.events.length > 0 && !s.events.includes(e.canonical_event)) return false;
  if (s.filter?.traceId && e.trace_id !== s.filter.traceId) return false;
  return true;
}

/** In-memory skeleton — enough to compose honestly, nothing pretending to
 *  be a ledger. Durability belongs to the gateway; this is the composing
 *  half. */
export function createComposer(now: () => Date = () => new Date()): Composer {
  const subs: { sub: ComposerSubscription; render: SectionRenderer }[] = [];
  const held = new Map<string, ComposableEvent[]>();
  const dirty = new Set<string>();

  return {
    subscribe(sub, render) {
      subs.push({ sub, render });
      if (!held.has(subscriptionKey(sub))) held.set(subscriptionKey(sub), []);
    },
    receive(event) {
      for (const { sub } of subs) {
        if (!matches(event, sub)) continue;
        const key = subscriptionKey(sub);
        const bucket = held.get(key)!;
        // Idempotency at the composer: the same envelope never composes twice.
        if (bucket.some((e) => e.idempotency_key === event.idempotency_key)) continue;
        bucket.push(event);
        dirty.add(key);
      }
    },
    compose() {
      const out: ComposedSection[] = [];
      for (const { sub, render } of subs) {
        const key = subscriptionKey(sub);
        if (!dirty.has(key)) continue;
        const events = held.get(key)!;
        out.push({
          artifact: sub.artifact,
          section: sub.section,
          composedFrom: events.map((e) => e.id),
          composedAt: now().toISOString(),
          content: render(events, sub),
        });
        dirty.delete(key);
      }
      return out;
    },
    held() {
      return held;
    },
  };
}

export const INTENT = `@miadi/hooks-artifact-composer — the intent, whole

An artifact today is a snapshot: someone composes it, publishes it, and it
starts aging the moment it lands. This package makes an artifact a
SUBSCRIPTION: a page declares which events feed which of its sections, the
gateway's fan-out delivers them, the composer recomposes only what changed,
and the page republishes — carrying, in every section, the ids of the exact
envelopes it was composed from.

Three laws, inherited from the episodes that born it:

1. STEWARDSHIP (miadichronicle://311): every input and output tracked, the
   lineage preserved — a section without its composedFrom trail is a claim,
   not a record.

2. NAMED RELATIONS (miadichronicle://090): every subscriber is a named
   relation with obligations — the subscription carries WHO is accountable
   for what the composition says. No wiretaps wearing a page's clothes.

3. WAKE, NOT BUILD: this composer plugs into seams that already exist —
   hooks-core's canonical events and envelopes, hooks-gateway's
   StreamPublisher fan-out, the first-witness ledger. It builds no second
   transport and no second truth.

The first audience: the ceremony-event-architecture visualization, composed
by hand on 2026-08-05, which this package exists to make self-composing.`;
