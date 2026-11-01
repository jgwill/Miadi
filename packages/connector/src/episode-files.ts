/**
 * Reading one text file an episode holds, through Miadi's file door
 * (`GET /api/chronicle/episodes/<ref>/files/<path>`, jgwill/Miadi#653), as the
 * signed-in person. Miadi decides what that person may read: the episode's
 * audience, the room rule (ceremony notes and captures), the vessel's path
 * guard and its 512 KiB text limit. The connector adds two things Miadi cannot
 * see from its side of the URL:
 *
 * - the path is checked before a URL is built, because a URL parser folds
 *   `a/../../people` into another route before Miadi ever reads it;
 * - the text is paged by UTF-8 bytes on character boundaries, each page
 *   carrying the whole file's sha256, so a reader can join the pages and prove
 *   they hold the file exactly (jgwill/Miadi#815).
 */
import { createHash } from "node:crypto";

/** The extensions Miadi's vessel reads as text (@medicine-wheel/episode-vessel TEXT_EXTENSIONS). */
export const TEXT_TYPES: Record<string, string> = {
  ".md": "text/markdown; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".yaml": "application/yaml; charset=utf-8",
  ".yml": "application/yaml; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

/**
 * The one Miadi permission that reads foundation documents without an API
 * tier (jgwill/Miadi#905). Miadi checks it on every read at
 * GET /api/chronicle/episodes/<ref>/foundations/<topic>/<file>.md.
 */
export const FOUNDATIONS_PERMISSION = "chronicle_foundations_read";

/** `foundations/<topic>/…/<file>.md`: what that permission reads, and nothing else. */
export function isFoundationDoc(segments: string[]): boolean {
  return segments.length >= 3 && segments[0] === "foundations" && extensionOf(segments.join("/")) === ".md";
}

export function holdsFoundationRead(permissions: readonly string[] | undefined): boolean {
  return Boolean(permissions?.includes("*") || permissions?.includes(FOUNDATIONS_PERMISSION));
}

/** The vessel's own limit for reading text whole (MAX_TEXT_BYTES). */
export const MAX_TEXT_BYTES = 512 * 1024;
export const DEFAULT_PAGE_BYTES = 100_000;
/** A page must hold the longest UTF-8 character. */
export const MIN_PAGE_BYTES = 4;

export class FileRefusal extends Error {
  constructor(
    readonly code: "invalid_path" | "invalid_offset" | "unsupported" | "changed",
    message: string,
  ) {
    super(message);
  }
}

/** The same rule as the vessel's assertRelativeFile, applied before any URL exists. */
export function checkRelativePath(value: string): string[] {
  if (!value || value.includes("\\") || value.includes("\0") || value.startsWith("/") || /^[a-z]+:/i.test(value)) {
    throw new FileRefusal("invalid_path", "Name a file by its path inside the episode, as get_evidence lists it (e.g. foundations/<topic>/README.md).");
  }
  const segments = value.split("/");
  if (segments.some((s) => !s || s === "." || s === ".." || s.startsWith(".") || /%2e|%2f|%5c|%00/i.test(s))) {
    throw new FileRefusal("invalid_path", "The path has an empty, '.', '..', hidden or encoded segment; episode files are read by their listed path only.");
  }
  return segments;
}

export function extensionOf(path: string): string {
  const name = path.slice(path.lastIndexOf("/") + 1);
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(dot).toLowerCase() : "";
}

/** `miadi-chronicle://548/foundations/x/README.md` → its episode and path; null for any other id. */
export function parseFileRef(id: string): { episode: string; path: string } | null {
  const m = /^miadi-chronicle:(?:\/\/)?([^/\s]+)\/(.+)$/.exec(id.trim());
  return m ? { episode: m[1]!, path: m[2]! } : null;
}

export function fileRef(episodeNumber: number | string, path: string): string {
  return `miadi-chronicle://${episodeNumber}/${path}`;
}

/** The episode number a folder carries (`2026-09-27-episode-548-…` → 548). */
export function episodeNumberOf(folder: string): number | null {
  const m = /(?:^|-)episode-0*(\d+)(?:-|$)/.exec(folder);
  return m ? Number.parseInt(m[1]!, 10) : null;
}

const sha256 = (bytes: Uint8Array) => createHash("sha256").update(bytes).digest("hex");

export interface MiadiText {
  episode: string;
  file: string;
  content: string;
  size: number;
  revision?: { sha256?: string; bytes?: number; modifiedAt?: string };
}

/**
 * One page of a file Miadi returned whole. `offset` must be 0 or a
 * `next.offset` this function gave, so a page never starts inside a character;
 * `revision`, when given, must still be the file's sha256, so pages of two
 * versions are never joined.
 */
export function pageOf(text: MiadiText, opts: { offset?: number; maxBytes?: number; revision?: string } = {}) {
  const bytes = Buffer.from(text.content, "utf8");
  const total = bytes.byteLength;
  const whole = sha256(bytes);
  if (opts.revision && opts.revision !== whole) {
    throw new FileRefusal("changed", `The file changed since that page was read (it was ${opts.revision}, it is ${whole} now). Read it again from offset 0.`);
  }
  const offset = opts.offset ?? 0;
  const maxBytes = Math.max(MIN_PAGE_BYTES, opts.maxBytes ?? DEFAULT_PAGE_BYTES);
  if (!Number.isInteger(offset) || offset < 0 || offset > total || (offset < total && (bytes[offset]! & 0xc0) === 0x80)) {
    throw new FileRefusal("invalid_offset", `offset must be 0 or a next.offset this tool returned (the file has ${total} bytes).`);
  }
  let end = Math.min(total, offset + maxBytes);
  while (end < total && (bytes[end]! & 0xc0) === 0x80) end--;
  const page = bytes.subarray(offset, end);
  const complete = end === total;
  // Miadi computed its sha256 over the text it decoded; the bytes on disk are
  // `size`. Both agree only when the file is valid UTF-8 and was read whole.
  const miadiSha = text.revision?.sha256;
  const verified = miadiSha === whole && total === text.size;
  return {
    bytes: total,
    sha256: whole,
    verified,
    ...(verified
      ? {}
      : {
          verification: miadiSha !== whole
            ? `Miadi named sha256 ${miadiSha ?? "none"}; the text received hashes to ${whole}.`
            : `The file is ${text.size} bytes on disk and ${total} bytes as UTF-8 text: it is not valid UTF-8, and the text holds replacement characters.`,
        }),
    ...(text.revision?.modifiedAt ? { modified_at: text.revision.modifiedAt } : {}),
    page: {
      offset,
      end,
      bytes: page.byteLength,
      sha256: sha256(page),
      complete,
      next: complete ? null : { offset: end, revision: whole },
    },
    text: page.toString("utf8"),
  };
}
