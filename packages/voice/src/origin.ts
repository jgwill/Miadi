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
export function sanitizeOriginToken(candidate?: string | null, longest = 200): string | undefined {
  if (typeof candidate !== "string") return undefined;
  const v = candidate.trim();
  if (!v || v.length > longest) return undefined; // 200 is MAX_FIELD_LENGTH in producer.ts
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
   * `"server"` is now earned rather than reserved *(2026-08-05)*: when the
   * declaration names this host and this user, the publish path asks the live
   * multiplexer whether the target exists (`probeOriginTarget`). It stamps
   * `"server"` on a hit, REFUSES the publish on a miss, and leaves
   * `"self-declared"` when nothing here could read that inventory — a foreign
   * host, an absent binary. The three cases are distinguishable in `verification`
   * below rather than collapsed into one word.
   */
  attested: "self-declared" | "server";
  /**
   * What the server itself could prove about the target, and how.
   *
   * Absent on the ~100 records published before this existed. `state: "absent"`
   * is never persisted — that publish is refused, so no record is written.
   */
  verification?: {
    state: "live" | "unprovable";
    /** The command run, verbatim. */
    probe: string;
    /** What it said, when it said something. */
    observed?: string;
    /** Why nothing could be proven. */
    reason?: string;
    at: string;
  };
}

/** What a publisher MUST send. Everything server-stamped is absent here.
 *
 *  Optionality here describes the *wire shape*, not permission: `requireOrigin`
 *  below refuses a publish whose declaration is incomplete. The fields stay
 *  optional in the type because a caller's object is `unknown` until checked,
 *  and a type that lied about what arrived would only move the check later. */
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

/** The longest folder a publisher may name: a conversation's folder in an episode is past 200 characters. */
export const MAX_CWD_LENGTH = 1024;

/** A working directory: the token's alphabet, with room for a deep folder. */
export function sanitizeOriginCwd(candidate?: string | null): string | undefined {
  return sanitizeOriginToken(candidate, MAX_CWD_LENGTH);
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
  const cwd = typeof input.cwd === "string" ? sanitizeOriginCwd(input.cwd) : undefined;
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

// ── The declaration gate ────────────────────────────────────────────────────
//
// WHY A GATE AND NOT A DEFAULT. William, 2026-08-04, looking at a card the MCP
// server had just published: *"I don't want to know, I want that enforcement of
// the data that the agent needs to supply when creating a voice about his
// environment and where he is — otherwise, REJECT THE VOICE CREATED"*, and then:
// *"nobody is capable of calling the API without supplying what is necessary in
// terms of the multiplexing for being steered back to have a discussion with
// them."*
//
// `resolveOrigin` above is deliberately forgiving: it downgrades an unresolvable
// target to `multiplexer: "none"` and hands back a record that still renders.
// That forgiveness is correct for READING the ledger — 100 records predate this
// rule and must keep displaying — and wrong for WRITING to it. A publisher that
// cannot be answered produces a voice nobody can reply to, which is the entire
// failure this file was created for and which shipped anyway because the field
// was optional. So: reading stays lenient, writing is gated, and the two live
// side by side rather than one being softened into the other.

/** Every field a publisher owes, and what obtaining it looks like. Reproduced
 *  verbatim in refusals so the caller is never left guessing at the shape. */
export const ORIGIN_CONTRACT = {
  /** `multiplexer: "none"` is a legal shape for an OLD record and an illegal
   *  declaration for a NEW publish: a voice that cannot be steered back to is
   *  the thing being refused, not a variant of it. */
  multiplexers: ["tmux", "herdr"] as const,
  /** Required of every publisher, whatever the multiplexer. */
  always: ["user", "host", "cwd", "multiplexer"] as const,
  /** Required in addition, per declared multiplexer. */
  byMultiplexer: {
    tmux: ["session"] as const,
    herdr: ["session", "workspace", "pane"] as const,
  },
} as const;

/** The shape to send, as an agent should write it. Kept as one string so the
 *  refusal a tool prints and the refusal an HTTP caller reads are the same. */
export const ORIGIN_CONTRACT_HELP =
  'origin must declare where you are and how to be answered:\n' +
  '  {\n' +
  '    "user":        "$(whoami)",\n' +
  '    "host":        "$(hostname -s)",\n' +
  '    "cwd":         "$(pwd)",\n' +
  '    "multiplexer": "tmux" | "herdr",\n' +
  '    // tmux  — required: session.  tmux display-message -p "#{session_name}"\n' +
  '    //         optional: window, pane ($TMUX_PANE)\n' +
  '    "session":   "stcbot",\n' +
  '    "pane":      "%127",\n' +
  '    // herdr — required: session, workspace, pane.  herdr pane list\n' +
  '    "workspace": "w1Y",\n' +
  '    "label":     "durable pane label when the pane carries one",\n' +
  '    // optional everywhere:\n' +
  '    "muxUser":   "owner of the multiplexer, when it is not you",\n' +
  '    "occupantId": "pid or agent id of whoever holds the pane now",\n' +
  '    "observedAt": "ISO time you read these values"\n' +
  '  }\n' +
  '\n' +
  'DO NOT COMPOSE THESE VALUES — read them. Inside herdr your own environment\n' +
  'already holds the truth, and it costs nothing:\n' +
  '  workspace  $HERDR_WORKSPACE_ID\n' +
  '  tab        $HERDR_TAB_ID\n' +
  '  pane       $HERDR_PANE_ID\n' +
  '  session    "default" when $HERDR_SOCKET_PATH is ~/.config/herdr/herdr.sock,\n' +
  '             otherwise the <name> in .../herdr/sessions/<name>/herdr.sock\n' +
  'Inside tmux: $TMUX_PANE and `tmux display-message -p "#{session_name}"`.\n' +
  '\n' +
  'THE SERVER CHECKS. A declaration naming this host and this user is probed\n' +
  'against the live multiplexer inventory before anything is spoken, and an\n' +
  'address that is not in it is REFUSED. An invented id is worse than a missing\n' +
  'one: it renders as steerable and sends the reply nowhere, or to a stranger.\n' +
  'Read the values in the same invocation that publishes — a pane id copied from\n' +
  'another message is a real id pointing at somebody else\'s terminal.';

/** A publish refused for want of a return address. Carries the failures
 *  individually so a caller can act on them without parsing prose. */
export class OriginDeclarationError extends Error {
  readonly problems: string[];
  readonly help: string;
  constructor(problems: string[]) {
    super(
      `refusing to publish: no usable return address. ` +
        `${problems.join("; ")}.\n\n${ORIGIN_CONTRACT_HELP}`,
    );
    this.name = "OriginDeclarationError";
    this.problems = problems;
    this.help = ORIGIN_CONTRACT_HELP;
  }
}

/**
 * Everything wrong with a declaration, as a list. Empty means publishable.
 *
 * Reports ALL problems rather than the first: an agent that must round-trip
 * once per missing field will stop supplying any of them.
 */
export function checkOriginInput(input: VoiceOriginInput | undefined | null): string[] {
  if (!input || typeof input !== "object") {
    return ["origin is absent — every publisher must declare one"];
  }
  const problems: string[] = [];

  const field = (name: "user" | "host" | "cwd") => {
    const raw = (input as Record<string, unknown>)[name];
    if (raw === undefined || raw === null || raw === "") {
      problems.push(`origin.${name} is missing`);
      return;
    }
    if (typeof raw !== "string") {
      problems.push(`origin.${name} must be a string`);
      return;
    }
    const longest = name === "cwd" ? MAX_CWD_LENGTH : 200;
    if (!sanitizeOriginToken(raw, longest)) {
      problems.push(
        `origin.${name} was rejected by the sanitizer — allowed characters are ` +
          `A-Z a-z 0-9 . _ : @ / % - and the value must be 1–${longest} characters`,
      );
    }
  };
  field("user");
  field("host");
  field("cwd");

  const declared = input.multiplexer;
  if (typeof declared !== "string" || !declared) {
    problems.push(
      `origin.multiplexer is missing — declare "tmux" or "herdr"`,
    );
  } else if (declared === "none") {
    problems.push(
      `origin.multiplexer "none" is refused on publish: a voice nobody can be ` +
        `steered back through cannot be answered, which is the whole reason this ` +
        `field exists. Publish from a tmux session or a herdr pane`,
    );
  } else if (declared !== "tmux" && declared !== "herdr") {
    problems.push(
      `origin.multiplexer "${declared}" is not one of ${ORIGIN_CONTRACT.multiplexers.join(", ")}`,
    );
  } else {
    for (const required of ORIGIN_CONTRACT.byMultiplexer[declared]) {
      const raw = (input as Record<string, unknown>)[required];
      if (typeof raw !== "string" || !sanitizeOriginToken(raw)) {
        problems.push(
          `origin.${required} is required when multiplexer is "${declared}"` +
            (required === "session" && declared === "herdr"
              ? " — herdr pane ids are session-scoped and the CLI defaults to `default`, " +
                "so a pane id without its session steers the wrong session"
              : ""),
        );
      }
    }
  }

  return problems;
}

/**
 * Resolve a declaration, or refuse the publish.
 *
 * The one entry point a write path should use. `resolveOrigin` stays available
 * for readers and for rendering old records; anything that appends to the
 * ledger goes through here.
 *
 * @throws OriginDeclarationError when the declaration cannot be answered.
 */
export function requireOrigin(
  input: VoiceOriginInput | undefined | null,
  serverHost: string,
  serverUser: string,
): VoiceOrigin {
  const problems = checkOriginInput(input);
  if (problems.length > 0) throw new OriginDeclarationError(problems);

  const origin = resolveOrigin(input, serverHost, serverUser);
  // Unreachable in practice — `checkOriginInput` passing means `resolveOrigin`
  // has everything it needs. Kept because a `!` here would be a lie waiting for
  // the day one of the two functions changes without the other.
  if (!origin) {
    throw new OriginDeclarationError(["origin could not be resolved from the declaration"]);
  }
  // `reach` other than "steerable" is a fact about the topology (a different
  // host, a stranger's socket), not a defect in the declaration — the publisher
  // did its part and the card says so plainly. `not-multiplexed` cannot occur:
  // "none" was already refused above.
  return origin;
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
