// Reading an episode off a voice record.
//
// DELIBERATELY NARROW. The ranked discovery order — how a tool decides which
// episode a caller is inside when nothing says so — is owed by
// `rispecs/voice-episode-binding/voice-episode-binding.spec.md`
// (§ Discovery resolution order), which landed 2026-08-04 in `6dc64e69`, and
// its enforcement ladder belongs to `produce()`, not here. What this module
// does is the part that needs no resolver: given a record that ALREADY carries
// a binding, say what it is. Three readings, in order:
//
//   1. `episode_binding.episode` — the top-level binding the spec rules
//      (§ The Binding Record), stamped by the server outside the caller
//      metadata spread since 2026-08-13 (jgwill/Miadi#604). Authoritative.
//   2. `metadata.episode` — written at publish time by anything going through
//      this client or the publish route before the top-level field existed.
//      The backfill-READ for the 41 live records that carry it; never
//      backfill-written.
//   3. a folder-shaped segment inside `project_path` or `pwd` — how the 7 of
//      100 records verified on 2026-08-04 name their episode, incidentally,
//      because an agent happened to be standing in the folder.
//
// Reading (3) is recognition, not inference: the string is either shaped like
// an episode folder or it is not. An explicit `episode_binding: null` does NOT
// stop readings (2) and (3): the resolvers do not run at publish time yet, so
// today's null means "the caller named nothing", not "the server ruled this
// voice episodeless after looking".

import { EPISODE_FOLDER_PATTERN, EPISODE_METADATA_KEY } from "./envelope.js";
import type { VoiceMessage } from "./envelope.js";

/** How a record's episode was arrived at. */
export type EpisodeBinding = "declared" | "path" | "none";

export interface EpisodeReading {
  episode: string | null;
  binding: EpisodeBinding;
}

/**
 * The fields `episodeOf` actually reads — a structural subset of `VoiceMessage`
 * so surfaces that carry their own narrower wire shape (`app/voice/[id]/
 * voice-room.tsx` declares one deliberately) can still consume THIS
 * implementation instead of growing a second one.
 */
export interface EpisodeSource {
  episode_binding?: { episode: string } | null;
  metadata?: Record<string, unknown>;
  project_path?: string | null;
  pwd?: string | null;
}

/** The wheel node id for an episode folder. */
export function episodeNodeId(folder: string): string {
  return `chronicle:${folder}`;
}

/** Strip a `chronicle:` prefix; return the folder name unchanged otherwise. */
export function episodeFolderOf(ref: string): string {
  return ref.startsWith("chronicle:") ? ref.slice("chronicle:".length) : ref;
}

/** The first episode-folder-shaped segment in a path, or null. */
export function episodeFromPath(candidate: string | null | undefined): string | null {
  if (!candidate) return null;
  const match = EPISODE_FOLDER_PATTERN.exec(candidate);
  return match ? match[0] : null;
}

/**
 * Which episode this record belongs to, and how we know.
 *
 * `null` with binding `none` is the honest answer for 93 of the 100 records that
 * existed on 2026-08-04 — not a failure, and not something to guess around.
 */
export function episodeOf(message: EpisodeSource): EpisodeReading {
  // 1 — the top-level binding, server-stamped, not caller-overridable.
  const bound = message.episode_binding?.episode;
  if (typeof bound === "string" && bound.trim()) {
    return { episode: episodeFolderOf(bound.trim()), binding: "declared" };
  }

  // 2 — the metadata key the 41 pre-#604 records carry. Read, never rewritten.
  const declared = message.metadata?.[EPISODE_METADATA_KEY];
  if (typeof declared === "string" && declared.trim()) {
    return { episode: episodeFolderOf(declared.trim()), binding: "declared" };
  }

  // 3 — recognition of a folder-shaped path segment.
  const fromPath =
    episodeFromPath(message.project_path) ?? episodeFromPath(message.pwd ?? null);
  if (fromPath) return { episode: fromPath, binding: "path" };

  return { episode: null, binding: "none" };
}

/** Every record bound to `episode`, newest last (ledger order preserved). */
export function filterByEpisode(
  messages: readonly VoiceMessage[],
  episode: string,
): VoiceMessage[] {
  const target = episodeFolderOf(episode);
  return messages.filter((m) => episodeOf(m).episode === target);
}

/**
 * The episode numbers an `ep<NNN>` reference could mean, given a folder list.
 *
 * The `ep<NNN>[.<II>][/<segment>]` grammar is owned by the episode-addressing
 * spec. This helper only resolves the number to the folders that carry it, and
 * returns ALL matches rather than picking one — choosing between two folders
 * claiming episode 300 is a decision, and it belongs to the caller.
 */
export function foldersForEpisodeNumber(
  folders: readonly string[],
  ref: string,
): string[] {
  // `ep569`, `episode-569`, `ep569-podcast`, `miadi-chronicle://569`, and a
  // bare `569` (jgwill/Miadi#920). After `ep` any non-digit may follow, as
  // before; a bare number must end the reference or meet `.` or `/`. The number
  // is compared as a number, so `ep44` and `ep044` both find `…-episode-044-…`.
  const ref1 = ref.trim().replace(/^miadi-chronicle:(?:\/\/)?/i, "");
  const match = /^ep(?:isode)?[-\s]?(\d+)(?!\d)/i.exec(ref1) ?? /^(\d+)(?=$|[./])/.exec(ref1);
  if (!match) return [];
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return [];
  return folders.filter((f) => {
    const m = /-episode-(\d+)-/.exec(f);
    return m !== null && Number(m[1]) === n;
  });
}
