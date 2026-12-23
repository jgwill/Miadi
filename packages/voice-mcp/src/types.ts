// Tool I/O shapes for @miadi/voice-mcp.
//
// These are the contract types the six tools speak. They are declared here so
// the tool surface is readable and typed before any handler exists — the
// scaffold's whole purpose. Every shape here is governed by a specification
// section named in `SPEC-LINKS.md`; where a rule belongs to a sibling spec it is
// cited, never restated, so there is exactly one source of truth for it.
//
// Canonical voice shapes (`VoiceMessage`, `VoiceLang`, persona identity) are
// owned by `@miadi/voice` and imported, not re-declared.

import type { VoiceLang, VoiceMessage, VoiceOriginInput } from "@miadi/voice";

export type { VoiceLang, VoiceMessage, VoiceOriginInput };

// ── Episode identity ────────────────────────────────────────────────────────

/**
 * The chronicle folder name — the primary key everywhere. Shaped
 * `YYYY-MM-DD-episode-NNN-slug`. Verified 2026-08-04: 146 folders of this shape
 * under `/srv/miadi/episodes/miadi-chronicle`, and the medicine wheel keys its
 * card `chronicle:<folder-name>`.
 */
export type EpisodeFolderName = string;

/** The wheel node id: `chronicle:<EpisodeFolderName>`. */
export type EpisodeNodeId = string;

/**
 * A reference an agent may hand a tool. The `ep<NNN>[.<II>][/<segment>]`
 * notation is owned by the addressing spec — this type only carries it.
 *
 * @see [episode-addressing spec § The Address Grammar · Notation]
 */
export type EpisodeRef = string;

/** How an episode was arrived at. Ranked resolution belongs to the binding spec. */
export type EpisodeResolutionMethod =
  | "explicit-ref"
  | "voice-record-binding"
  | "session-origin"
  | "cwd"
  | "wheel-search"
  | "unresolved";

/**
 * The answer to "which episode is this?" — always carrying *why*, and always
 * able to say it does not know.
 *
 * The order the resolvers are consulted, and the confidence each yields, are
 * governed by [voice-episode-binding spec § Discovery resolution order]. This
 * package consumes that order; it does not define one.
 */
export interface EpisodeResolution {
  /** `null` when nothing adequate was found — a valid, expected answer. */
  episode: EpisodeFolderName | null;
  nodeId: EpisodeNodeId | null;
  method: EpisodeResolutionMethod;
  /** Human-readable account of what was matched. Never omitted. */
  reason: string;
  /** Candidates considered but not chosen, best-first. */
  alternatives: Array<{
    episode: EpisodeFolderName;
    method: EpisodeResolutionMethod;
    reason: string;
  }>;
}

// ── Playback ────────────────────────────────────────────────────────────────

/**
 * One playable voice. `url` is the streamable address served by the Miadi
 * server (`GET /api/voice/audio/<key>` — verified 2026-08-04 returning 200
 * `audio/mpeg`). `path` is the on-disk location when the local audio store is
 * the active driver, offered so a caller on the same host can play it directly.
 *
 * @see [voice-episode-binding spec § Playback path]
 */
export interface PlayableVoice {
  messageId: string;
  url: string;
  path?: string;
  contentType: string;
  persona: string;
  lang: VoiceLang;
  timestamp: string;
  /** The spoken text. Present on every record in the live ledger. */
  text: string;
  listened: boolean;
  /** How this voice came to belong to this episode. */
  binding: EpisodeResolutionMethod;
}

export interface PlayEpisodeResult {
  resolution: EpisodeResolution;
  voices: PlayableVoice[];
  /** Voices found for the episode but not playable, each with the reason. */
  unplayable: Array<{ messageId: string; reason: string }>;
}

// ── Publication ─────────────────────────────────────────────────────────────

/**
 * Producing a voice already bound to an episode. Binding is established at
 * publish time rather than inferred later — the whole point of the tool.
 *
 * @see [voice-episode-binding spec § Enforcement decision table]
 */
export interface PublishToEpisodeInput {
  text: string;
  episode?: EpisodeRef;
  persona?: string;
  lang?: VoiceLang;
  /** Free-form classification carried into the ledger record's `source`. */
  source?: string;
  /**
   * The publisher's return address. **Required.** Passed through untouched to
   * the voice layer, which stamps the server-owned fields itself and refuses a
   * publish whose declaration cannot be answered — absent, incomplete, or
   * `multiplexer: "none"`. Shape, the required-field rule, and the
   * self-declared/server attestation rule are owned by `@miadi/voice`
   * (`checkOriginInput`, `ORIGIN_CONTRACT_HELP`).
   */
  origin: VoiceOriginInput;
}

export interface PublishToEpisodeResult {
  message: VoiceMessage;
  resolution: EpisodeResolution;
  /** The address the voice can be played from immediately. */
  playable: PlayableVoice;
}

// ── Dialogue ────────────────────────────────────────────────────────────────

/** One spoken turn of a dialogue, in the order it is heard. */
export interface DialogueTurnInput {
  persona: string;
  text: string;
  lang?: VoiceLang;
}

export interface PublishDialogueInput {
  /** At most 40 turns. Each persona must be producible; none is replaced. */
  turns: DialogueTurnInput[];
  episode?: EpisodeRef;
  lang?: VoiceLang;
  source?: string;
  /** The caller's id for the dialogue. A UUID is made when absent. */
  dialogueId?: string;
  /** Silence after each turn in the joined track, 0 to 3000 ms. */
  gapMs?: number;
  /** Required, as for `publishToEpisode`. */
  origin: VoiceOriginInput;
  /** Passengers on every record, such as the prompt versions that wrote the dialogue. */
  metadata?: Record<string, unknown>;
}

export interface PublishDialogueResult {
  dialogue: { id: string; of: number; cast: string[] };
  resolution: EpisodeResolution;
  /** The joined track: the one a person plays. */
  joined: PlayableVoice;
  /** Each turn, in dialogue order. */
  turns: PlayableVoice[];
}

// ── Listing ─────────────────────────────────────────────────────────────────

export interface ListEpisodeVoicesInput {
  episode?: EpisodeRef;
  /** Substring match over the record's spoken text. */
  query?: string;
  persona?: string;
  lang?: VoiceLang;
  listened?: boolean;
  limit?: number;
}

export interface ListEpisodeVoicesResult {
  resolution: EpisodeResolution;
  total: number;
  voices: PlayableVoice[];
}

// ── Episode creation and the five-stage closing gate ────────────────────────

/**
 * The five stages of a Chronicle episode, each proven separately. `mkepisode`
 * exits 0 whether registration succeeded, skipped, or failed, so the gate
 * belongs to the caller. This type exists so an MCP tool can never report a
 * later word than the stage it proved.
 *
 * @see [voice-mcp spec § The closing gate is part of the tool, not after it]
 * @see /etc/claude-code/skills/chronicle-episode-closing/SKILL.md
 */
export type ClosingStage =
  | "created"
  | "committed"
  | "pushed"
  | "registered"
  | "receipt-verified";

export interface ClosingStageProof {
  stage: ClosingStage;
  /** `owed` is a first-class state — the honest word for "not proven yet". */
  state: "proven" | "owed" | "failed";
  /** The command run, verbatim, so a human can re-run it. */
  probe: string;
  /** What that command actually said. Never a summary of what it should say. */
  observed: string;
}

export interface CreateEpisodeInput {
  /** Positive integer, must be free — `mkepisode` refuses a number in use. */
  number: number;
  title: string;
  /** The desired result this episode advances. */
  goal: string;
  /** Ordered provenance locators, `owner/repo#n`. Required, repeatable. */
  references: string[];
  /** Who reads it: `community` (the default, people signed in) or `public` (everyone). */
  audience?: "community" | "public";
  /** Voice to publish into the vessel the moment it exists. It publishes like
   *  any other voice and therefore owes the same return address. */
  firstVoice?: { text: string; persona?: string; lang?: VoiceLang; origin: VoiceOriginInput };
}

export interface CreateEpisodeResult {
  episode: EpisodeFolderName;
  nodeId: EpisodeNodeId;
  path: string;
  /** Who reads the new episode. */
  audience: "community" | "public";
  /** Every stage, with its proof. Stages the tool cannot perform read `owed`. */
  closing: ClosingStageProof[];
  /** The exact commands a human runs to redeem each `owed` stage, in order. */
  owedActions: string[];
  firstVoice?: PublishToEpisodeResult;
}

export interface ClosingStatusResult {
  episode: EpisodeFolderName;
  closing: ClosingStageProof[];
  /** Drift shape names as reported by the chronicle reconciler, when any. */
  drift: string[];
  owedActions: string[];
}
