// The return address a voice message carries: who published it, and where that
// publisher can be reached so a listener can answer it.
//
// WHY THIS EXISTS. William, 2026-07-29, hearing narration from several agents in
// one feed: *"if other LLM communicate thru voice it will send to the wrong place
// (you thru tmux 'stcbot' session!!!). We shall force agent when writing to the
// voice a schema that force them to tell which username@machine they are and
// which multiplexer (tmux session name) and if herdr space/tab/pane so we can
// steer them from something under the voice they published."*
//
// The reply address must be declared by the speaker, never inferred by the
// listener. The bug that proves it was already shipping: `VoiceCard.tsx:59` reads
// `pwd` from the message, while `:130` builds `ssh -t ${config.user}@${config.host}`
// from GLOBAL config — so that chip has been printing the wrong machine for every
// message published from anywhere else.
//
// DRIFT CHECK, done before adding a top-level field rather than assumed:
// `packages/voice/schemas/voice-message.schema.json` declares
// `"additionalProperties": true` at the top level, and nothing in this repo
// enforces the schema (no source file references it). So `origin` is a
// first-class field rather than a passenger in `metadata`.

/** A herdr or tmux identifier safe to place in a URL or a command plan.
 *  Mirrors `sanitizePwd`'s stance: return the value or return nothing, never a
 *  half-cleaned string. Shell metacharacters, spaces and quotes are rejected
 *  outright because these values reach `tmux send-keys` plans downstream. */
export function sanitizeOriginToken(candidate?: string | null): string | undefined {
  if (typeof candidate !== "string") return undefined;
  const v = candidate.trim();
  if (!v || v.length > 200) return undefined; // MAX_FIELD_LENGTH in producer.ts
  // `%` is present because tmux pane ids are `%127`. Its absence silently
  // voided every tmux pane id — found by review, not by a test.
  return /^[A-Za-z0-9._:@/%-]+$/.test(v) ? v : undefined;
}

/** Published from a tmux session. `session` is the durable handle. */
export interface VoiceOriginTmux {
  multiplexer: "tmux";
  /** Session name — survives detach and is what `tmux send-keys -t` takes. */
  session: string;
  window?: string;
  pane?: string;
}

/**
 * Published from a herdr pane. `pane` is `w1Y:pE` shaped and does NOT survive a
 * herdr restart; `label` does. Measured 2026-07-29 on this host: 13 workspaces,
 * 31 panes, and only 10 of 31 carry a label — so both are recorded and `label`
 * is the one a link should prefer when present.
 */
export interface VoiceOriginHerdr {
  multiplexer: "herdr";
  /**
   * The herdr SESSION name — the field whose absence reproduced William's
   * original objection inside its own fix. Verified 2026-07-29: `herdr session
   * list` shows multiple sessions for user `mia`, `packages/tide/src/herdr.ts:23`
   * states pane ids are "still session-scoped", and `@miadi/tide` invokes `herdr`
   * bare, so it only ever reaches `default`. A link built from a pane id alone
   * steers `default` no matter which session published the message.
   */
  session: string;
  workspace: string;
  tab?: string;
  pane: string;
  /** Durable across herdr restarts. Prefer this when building an address. */
  label?: string;
}

/** Published by something that is not in a multiplexer — a cron job, a webhook,
 *  a human at a browser. Recorded explicitly so "unreachable" is a statement
 *  rather than a missing field. */
export interface VoiceOriginNone {
  multiplexer: "none";
  /** Free text: what published it, when there is no pane to return to. */
  agent?: string;
}

export type VoiceOriginTarget = VoiceOriginTmux | VoiceOriginHerdr | VoiceOriginNone;

/**
 * How answerable this message is, decided by the SERVER at publish time rather
 * than claimed by the publisher — so a listener can tell before tapping whether
 * there is anywhere to go.
 */
export type VoiceOriginReach =
  /** Same host as the portal, and named a multiplexer target: a link can be built. */
  | "steerable"
  /** Declared a different host. Nothing here can reach it; say so, do not offer. */
  | "other-host"
  /**
   * Same host, different user's multiplexer. Ten users hold 0700 tmux sockets on
   * gaia and the executor is one of them, so this is unreachable in practice and
   * must never be presented as steerable.
   */
  | "other-user"
  /** Declared no multiplexer. There is no pane to answer. */
  | "not-multiplexed"
  /** Malformed or partial declaration. Never resolve this into a guess. */
  | "unknown";

export interface VoiceOrigin {
  schemaVersion: 1;
  /** The publisher's own claim. */
  user: string;
  /** The publisher's own claim. Compared against `serverHost` to set `reach`. */
  host: string;
  target: VoiceOriginTarget;
  /** Working directory, if the publisher offered one. Sanitized like `pwd`. */
  cwd?: string;
  /**
   * Who owns the multiplexer the keystrokes would land in — a different fact
   * from `user`, which is who the process runs as. Verified 2026-07-29: pane
   * `w2K:p2` inside **mia's** herdr hosts a shell logged in as `jgi`. Conflating
   * them is how text reaches a stranger's terminal while every field looks right.
   */
  muxUser?: string;
  /**
   * A fingerprint of whoever occupied the target when this was published — pid,
   * start time, or an agent id. An address perishes: 21 of 31 panes on this host
   * carry no label, so the perishable path is the common one. Compared at send
   * time; a mismatch is a refusal, never a fallback.
   */
  occupantId?: string;
  /** When the address was observed. Staleness is a fact, not an inference. */
  observedAt?: string;

  // ── Stamped by the server, not accepted from the caller ────────────────────

  /** The host that accepted this publish. Always stamped; never caller-supplied. */
  serverHost: string;
  /** The user the portal runs as — the identity that would execute a send. */
  serverUser: string;
  /** Server's verdict on answerability. See VoiceOriginReach. */
  reach: VoiceOriginReach;
  /**
   * Whether anything actually verified the publisher's claim about itself.
   *
   * `"self-declared"` is the honest value today: the publish route has no way to
   * confirm that a caller holding a writer token really occupies the session it
   * names. A caller can therefore claim to be a pane it is not, and a listener
   * who trusts it would aim their own deliberate keystrokes at a stranger's
   * terminal. Rendering MUST surface this rather than hide it.
   *
   * `"server"` is reserved for after an agent registers its pane and the route
   * stamps what it verified. Until that exists, this field is the difference
   * between a known limitation and a silent lie.
   */
  attested: "self-declared" | "server";
}

/** What a publisher may send. Everything server-stamped is absent here. */
export type VoiceOriginInput = {
  user?: unknown;
  host?: unknown;
  cwd?: unknown;
  multiplexer?: unknown;
  session?: unknown;
  window?: unknown;
  pane?: unknown;
  workspace?: unknown;
  tab?: unknown;
  label?: unknown;
  agent?: unknown;
  muxUser?: unknown;
  occupantId?: unknown;
  observedAt?: unknown;
};

function str(v: unknown): string | undefined {
  return typeof v === "string" ? sanitizeOriginToken(v) : undefined;
}

/**
 * Build a `VoiceOrigin` from a caller's declaration plus what the server knows.
 *
 * Returns `undefined` only when the caller declared nothing at all — a partial
 * or malformed declaration becomes `reach: "unknown"` rather than disappearing,
 * because a listener needs to see that something was claimed and could not be
 * resolved.
 */
export function resolveOrigin(
  input: VoiceOriginInput | undefined | null,
  serverHost: string,
  serverUser: string,
): VoiceOrigin | undefined {
  if (!input || typeof input !== "object") return undefined;

  const user = str(input.user);
  const host = str(input.host);
  const cwd = str(input.cwd);
  const declared = typeof input.multiplexer === "string" ? input.multiplexer : undefined;

  let target: VoiceOriginTarget;
  if (declared === "tmux") {
    const session = str(input.session);
    target = session
      ? { multiplexer: "tmux", session, window: str(input.window), pane: str(input.pane) }
      : { multiplexer: "none", agent: str(input.agent) };
  } else if (declared === "herdr") {
    const workspace = str(input.workspace);
    const pane = str(input.pane);
    // The session is REQUIRED, not optional. herdr pane ids are session-scoped
    // and the CLI defaults to `default`, so a herdr origin without a session is
    // an address that silently points at the wrong session. Declaring herdr and
    // omitting it degrades to unreachable rather than resolving into a guess.
    const session = str(input.session);
    target =
      workspace && pane && session
        ? { multiplexer: "herdr", session, workspace, tab: str(input.tab), pane, label: str(input.label) }
        : { multiplexer: "none", agent: str(input.agent) };
  } else {
    target = { multiplexer: "none", agent: str(input.agent) };
  }

  // The server's verdict. A publisher cannot talk its way into "steerable".
  // Order matters: host, then user, then multiplexer. A wrong host makes the user
  // question moot, and a foreign user makes the pane question moot.
  const muxUser = str(input.muxUser) ?? user;
  let reach: VoiceOriginReach;
  if (!user || !host) {
    reach = "unknown";
  } else if (host !== serverHost) {
    reach = "other-host";
  } else if (muxUser !== serverUser) {
    // Same machine, someone else's multiplexer. tmux and herdr sockets are 0700
    // and per-user, so this is unreachable in fact — and it is the case that
    // would otherwise look perfectly steerable while landing nowhere, or worse,
    // in a pane belonging to another person.
    reach = "other-user";
  } else if (target.multiplexer === "none") {
    reach = "not-multiplexed";
  } else {
    reach = "steerable";
  }

  return {
    schemaVersion: 1,
    user: user ?? "unknown",
    host: host ?? "unknown",
    target,
    ...(cwd ? { cwd } : {}),
    ...(muxUser ? { muxUser } : {}),
    ...(str(input.occupantId) ? { occupantId: str(input.occupantId)! } : {}),
    ...(typeof input.observedAt === "string" ? { observedAt: input.observedAt } : {}),
    serverHost,
    serverUser,
    reach,
    attested: "self-declared",
  };
}

/**
 * The address a listener navigates to, or `null` when there is nowhere to go.
 * Prefers the durable handle: a herdr `label` over its `pane`, because a pane id
 * does not survive a herdr restart.
 */
export function originTarget(origin: VoiceOrigin | undefined | null): {
  multiplexer: "tmux" | "herdr";
  key: "session" | "label" | "pane";
  value: string;
  /** herdr only, and REQUIRED downstream: pane ids are session-scoped. */
  session?: string;
  /** The perishable id, carried alongside a durable key so a caller can warn. */
  pane?: string;
  /** True when `value` survives a multiplexer restart. */
  durable: boolean;
} | null {
  if (!origin || origin.reach !== "steerable") return null;
  const t = origin.target;
  if (t.multiplexer === "tmux") {
    return { multiplexer: "tmux", key: "session", value: t.session, pane: t.pane, durable: true };
  }
  if (t.multiplexer === "herdr") {
    return t.label
      ? { multiplexer: "herdr", key: "label", value: t.label, session: t.session, pane: t.pane, durable: true }
      : { multiplexer: "herdr", key: "pane", value: t.pane, session: t.session, pane: t.pane, durable: false };
  }
  return null;
}
