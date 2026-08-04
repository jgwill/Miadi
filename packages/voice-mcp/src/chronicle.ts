// Reading the chronicle from disk.
//
// The episode corpus is 146 folders shaped `YYYY-MM-DD-episode-NNN-slug` under
// `MIADI_CHRONICLE_ROOT` (verified 2026-08-04). This module answers two
// questions about them and nothing else: which folders exist, and which folder a
// caller's reference means.
//
// It does NOT decide which episode an agent is "in" when nothing says so. That
// ranked order is owed by the voice-episode-binding spec, and a resolver written
// here would become a competing definition of it.

import { promises as fs } from "node:fs";
import path from "node:path";

import { EPISODE_FOLDER_PATTERN, foldersForEpisodeNumber, episodeFolderOf } from "@miadi/voice-client";

/** Folder names in the chronicle root, newest first (they sort by date prefix). */
export async function listEpisodeFolders(chronicleRoot: string): Promise<string[]> {
  let entries: string[];
  try {
    entries = (await fs.readdir(chronicleRoot, { withFileTypes: true }))
      .filter((e) => e.isDirectory())
      .map((e) => e.name);
  } catch {
    // An unreadable chronicle root is an empty corpus, not a crash: every tool
    // that calls this can still answer honestly with "no episode found".
    return [];
  }
  return entries.filter((name) => isEpisodeFolder(name)).sort().reverse();
}

/** True when the whole name is an episode folder, not merely contains one. */
export function isEpisodeFolder(name: string): boolean {
  const m = EPISODE_FOLDER_PATTERN.exec(name);
  return m !== null && m[0] === name;
}

export interface RefMatch {
  /** The single folder this reference names, or null when it names none or many. */
  folder: string | null;
  /** Every folder the reference could mean. Length > 1 is a real answer. */
  candidates: string[];
  /** Which form the reference took. */
  form: "folder" | "node-id" | "number" | "unrecognised";
}

/**
 * Which folder a caller's reference means.
 *
 * Accepts the folder name, the wheel node id `chronicle:<folder>`, and the
 * `ep<NNN>` number form owned by the episode-addressing spec. When a number
 * matches two folders this returns BOTH and picks neither — choosing between two
 * folders claiming episode 300 is a decision, and it belongs to a human.
 */
export function matchRef(ref: string, folders: readonly string[]): RefMatch {
  const raw = ref.trim();
  const bare = episodeFolderOf(raw);
  const form = raw.startsWith("chronicle:") ? "node-id" : "folder";

  if (isEpisodeFolder(bare)) {
    const exists = folders.includes(bare);
    return { folder: exists ? bare : null, candidates: exists ? [bare] : [], form };
  }

  const byNumber = foldersForEpisodeNumber(folders, bare);
  if (byNumber.length === 1) return { folder: byNumber[0]!, candidates: byNumber, form: "number" };
  if (byNumber.length > 1) return { folder: null, candidates: byNumber, form: "number" };

  return { folder: null, candidates: [], form: "unrecognised" };
}

/** Absolute path of an episode folder. */
export function episodePath(chronicleRoot: string, folder: string): string {
  return path.join(chronicleRoot, folder);
}
