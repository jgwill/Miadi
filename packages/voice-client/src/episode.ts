// Reading an episode off a voice record.
//
// ⚠️ PROVISIONAL, AND DELIBERATELY NARROW. The ranked discovery order — how a
// tool decides which episode a caller is inside when nothing says so — is owed
// by the voice-episode-binding spec, which is not yet written (see
// `packages/voice-mcp/SPEC-LINKS.md` § What the missing document blocks).
// Inventing that order here would create a second source of truth for it, and
// it would be the wrong one.
//
// What this module does instead is the part that needs no ruling: given a record
// that ALREADY carries a binding, say what it is. Two readings, in order:
//
//   1. `metadata.episode` — written at publish time by anything going through
//      this client or the publish route. Authoritative.
//   2. a folder-shaped segment inside `project_path` or `pwd` — how the 7 of 100
//      records verified on 2026-08-04 name their episode, incidentally, because
//      an agent happened to be standing in the folder.
//
// Reading (2) is recognition, not inference: the string is either shaped like an
// episode folder or it is not.

import { EPISODE_FOLDER_PATTERN, EPISODE_METADATA_KEY } from "./envelope.js";
import type { VoiceMessage } from "./envelope.js";

/** How a record's episode was arrived at. */
export type EpisodeBinding = "declared" | "path" | "none";

export interface EpisodeReading {
  episode: string | null;
  binding: EpisodeBinding;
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
export function episodeOf(message: VoiceMessage): EpisodeReading {
  const declared = message.metadata?.[EPISODE_METADATA_KEY];
  if (typeof declared === "string" && declared.trim()) {
    return { episode: episodeFolderOf(declared.trim()), binding: "declared" };
  }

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
  const match = /^ep(?:isode)?[-\s]?(\d+)/i.exec(ref.trim());
  if (!match) return [];
  const n = Number(match[1]);
  if (!Number.isFinite(n)) return [];
  const needle = `-episode-${n}-`;
  return folders.filter((f) => f.includes(needle));
}
