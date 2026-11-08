// The voice wire envelope — one definition of what crosses `/api/voice/*`.
//
// WHY THIS FILE EXISTS. Until now the shape of a publish request lived in three
// places that agreed only by luck: the hand-parsed `Record<string, unknown>` at
// the top of `app/api/voice/publish/route.ts`, the `fetch` bodies in
// `app/voice/components/*`, and whatever an agent guessed from a README. Three
// readings of one contract is three chances to drift. The routes keep their own
// runtime validation — a server never trusts a caller's types — but the *shape*
// they validate against is declared here, once.
//
// Canonical record shapes (`VoiceMessage`, `VoiceLang`, `VoiceOriginInput`,
// `PersonaMap`) belong to `@miadi/voice` and are imported, never re-declared.
// This file describes only the envelope around them: what a caller sends, what
// a route answers, and where each lives.

import type {
  PersonaMap,
  VoiceLang,
  VoiceMessage,
  VoiceOriginInput,
} from "@miadi/voice";

export type { PersonaMap, VoiceLang, VoiceMessage, VoiceOriginInput };

// ── Routes ──────────────────────────────────────────────────────────────────

/**
 * Every voice route, as one table. A path typed twice is a path that will be
 * typo'd once.
 *
 * Verified against the filesystem 2026-08-04: these ten are exactly the route
 * handlers under `app/api/voice/`.
 */
export const VOICE_ROUTES = {
  publish: "/api/voice/publish",
  /** Several personas in order, joined into one track (jgwill/Miadi#920). */
  dialogue: "/api/voice/dialogue",
  review: "/api/voice/review",
  agents: "/api/voice/agents",
  stream: "/api/voice/stream",
  messages: "/api/voice/messages",
  unlistened: "/api/voice/messages/unlistened",
  listenAll: "/api/voice/messages/listen-all",
  message: (id: string) => `/api/voice/messages/${encodeURIComponent(id)}`,
  listened: (id: string) => `/api/voice/messages/${encodeURIComponent(id)}/listened`,
  /** `key` is already a safe single segment; the route rejects traversal. */
  audio: (key: string) => `/api/voice/audio/${key}`,
} as const;

/**
 * The routes that call `requireMiadiAuth(req, { write: true })` and therefore
 * demand a **writer** token from any non-loopback caller.
 *
 * Read from the route sources 2026-08-04. A reader token on any of these answers
 * 401 — which is the failure `lib/api-tokens.ts` was written about: "the tools
 * looked broken when the credential was simply one tier too low". This set is
 * what lets the client say that in words instead of a bare status code.
 */
export const WRITE_GATED_ROUTES: readonly string[] = [
  VOICE_ROUTES.publish,
  VOICE_ROUTES.dialogue,
  VOICE_ROUTES.review,
  VOICE_ROUTES.listenAll,
  // `/api/voice/messages/<id>/listened` — matched by suffix, the id varies.
  "/listened",
];

/** True when this path is one the server will demand a writer token for. */
export function isWriteGated(path: string): boolean {
  return WRITE_GATED_ROUTES.some((gated) =>
    gated.startsWith("/api") ? path === gated : path.endsWith(gated),
  );
}

// ── Episode binding ─────────────────────────────────────────────────────────

/**
 * Where an episode binding was written on a ledger record BEFORE the spec-ruled
 * top-level field existed.
 *
 * Since 2026-08-13 (jgwill/Miadi#604) the binding lives at
 * `VoiceMessage.episode_binding` — top-level, owned by `@miadi/voice`, stamped
 * by `produce()` outside the caller-metadata spread, exactly where
 * `voice-episode-binding.spec.md` § The Binding Record puts it. This metadata
 * key remains the backfill-READ for the 41 live records that predate the field
 * (`episodeOf` consults it second), and the route keeps writing it for now so
 * pre-#604 readers keep resolving. Never backfill-written.
 *
 * The constant exists so publisher and reader cannot disagree about the key.
 */
export const EPISODE_METADATA_KEY = "episode";

/**
 * A chronicle episode folder name: `YYYY-MM-DD-episode-NNN-slug`. The primary
 * key everywhere — the medicine wheel keys its card `chronicle:<folder-name>`.
 * Grammar owned by the episode-addressing spec; this pattern only recognises it.
 */
export const EPISODE_FOLDER_PATTERN = /\d{4}-\d{2}-\d{2}-episode-\d+-[a-z0-9][a-z0-9-]*/i;

// ── Publish ─────────────────────────────────────────────────────────────────

/**
 * What a publisher sends to `POST /api/voice/publish`.
 *
 * Field names are the wire names — snake_case where the route already reads
 * snake_case — because renaming them here would make this document a translation
 * layer rather than a contract.
 */
export interface VoicePublishRequest {
  /** Text to speak. Refused empty; capped at `MAX_TEXT_LENGTH` by the route. */
  text: string;
  /** Assembly persona id. An unknown persona is a 400, not a fallback. */
  persona?: string;
  lang?: VoiceLang;
  /** Classification carried into the record's `source`. Defaults to `manual`. */
  source?: string;
  /** Working directory of the publisher; sanitized server-side. */
  project_path?: string;
  /**
   * The episode this voice belongs to, as a folder name. Written **with** the
   * record rather than inferred from it later — the whole reason this field
   * exists. The route stores it at `metadata.episode`.
   */
  episode?: string;
  /**
   * The publisher's return address. **Required** — `POST /api/voice/publish`
   * answers `400 { error, problems, help }` when it is absent, incomplete, or
   * declares `multiplexer: "none"`. A voice nobody can be steered back through
   * cannot be answered, and that is the one thing this field exists to prevent.
   *
   * Server-owned fields (`serverHost`, `serverUser`, `reach`, `attested`) are
   * stamped by the voice layer and cannot be supplied here.
   *
   * The rule itself lives in `@miadi/voice` — `checkOriginInput()` and
   * `ORIGIN_CONTRACT_HELP`. This package states that the field is owed; it does
   * not hold a second copy of what "adequate" means.
   */
  origin: VoiceOriginInput;
  /** Free-form passengers merged into the record's `metadata`. */
  metadata?: Record<string, unknown>;
}

/** `201 { message }` from `POST /api/voice/publish`. */
export interface VoicePublishResponse {
  message: VoiceMessage;
}

/** One spoken turn of a dialogue, in the order it is heard. */
export interface VoiceDialogueTurn {
  /** A producible persona id. An unknown persona is a 400, never replaced. */
  persona: string;
  text: string;
  lang?: VoiceLang;
}

/**
 * What a publisher sends to `POST /api/voice/dialogue` (jgwill/Miadi#920).
 *
 * Every turn is produced as `publish` produces one voice, with the same return
 * address and episode binding, and carries `metadata.dialogue = { id, turn, of }`.
 * The turns are then joined into one more voice, persona `dialogue`.
 */
export interface VoiceDialogueRequest {
  /** At most 40 turns, each under `MAX_TEXT_LENGTH` characters. */
  turns: VoiceDialogueTurn[];
  /** Language for turns that do not name one. */
  lang?: VoiceLang;
  source?: string;
  project_path?: string;
  /** Folder name of the episode every turn and the joined track belong to. */
  episode?: string;
  /** The caller's id for the dialogue. A UUID is made when absent. */
  dialogue_id?: string;
  /** Silence after each turn in the joined track, 0 to 3000 ms. Default 350. */
  gap_ms?: number;
  origin: VoiceOriginInput;
  metadata?: Record<string, unknown>;
}

/**
 * One line of the NDJSON answer `POST /api/voice/dialogue` streams when asked
 * with `accept: application/x-ndjson`: `turn` after each turn is in the ledger,
 * `waiting` every 30 seconds, then `done` (the response fields) or `error`.
 */
export type VoiceDialogueEvent =
  | { event: "turn"; turn: number; of: number; id: string; persona: string; status?: undefined }
  | { event: "waiting"; at: string; status?: undefined }
  | ({ event: "done"; status: 201 } & VoiceDialogueResponse)
  | { event: "error"; status: number; error: string; problems?: string[]; help?: string; produced?: string[] };

/** `201` from `POST /api/voice/dialogue`. */
export interface VoiceDialogueResponse {
  dialogue: { id: string; of: number; cast: string[] };
  /** One record per turn, in dialogue order. */
  turns: VoiceMessage[];
  /** The joined track, persona `dialogue`. */
  joined: VoiceMessage;
}

// ── Reads ───────────────────────────────────────────────────────────────────

/** `GET /api/voice/messages` — the full manifest. */
export interface VoiceManifestResponse {
  messages: VoiceMessage[];
}

/** `GET /api/voice/messages/:id` — `{ message }`, or 404 for an id never published. */
export interface VoiceMessageResponse {
  message: VoiceMessage;
}

/** `GET /api/voice/messages/unlistened`. */
export interface VoiceUnlistenedResponse {
  count: number;
  messages: VoiceMessage[];
}

/** `GET /api/voice/agents` — persona map keyed by id; `{}` when none exist. */
export type VoiceAgentsResponse = PersonaMap;

// ── Writes other than publish ───────────────────────────────────────────────

/** `POST /api/voice/messages/:id/listened`. */
export interface VoiceListenedResponse {
  ok: true;
  message: VoiceMessage;
}

/** `POST /api/voice/messages/listen-all`. */
export interface VoiceListenAllResponse {
  ok: true;
  marked: number;
}

// ── Review (#457 channel adapter) ───────────────────────────────────────────

/**
 * `POST /api/voice/review` — the `miadi.plan.audio_review.requested` payload.
 * The delivery manifest it answers with is owned by `@miadi/voice`
 * (`DeliveryManifest`) and imported by callers that need it.
 */
export interface VoiceReviewRequest {
  text: string;
  persona?: string;
  lang?: VoiceLang;
  target?: string;
  source_session_id?: string;
  plan_pane_id?: string;
  review_pack_id?: string;
  project_path?: string;
  metadata?: Record<string, unknown>;
  /** The requester's return address. Required for a live delivery, which writes
   *  a record; a dry run writes none and needs none. Same rule as `publish`. */
  origin?: VoiceOriginInput;
  /** Produce a manifest with no live TTS or network. Also `?dry_run=1`. */
  dry_run?: boolean;
}

// ── Errors ──────────────────────────────────────────────────────────────────

/** Every voice route's failure body: `{ error, message? }`. */
export interface VoiceErrorResponse {
  error: string;
  message?: string;
}
