// A composition delivered to an episode of another platform (`miadi.composition.delivered`).
//
// The composer names the episode, the purpose in their own words, and the few files that carry the piece.
// This module hashes each file, builds the CloudEvent that names them, checks it with the same rules the
// receiver applies (`@miadi/hooks-core` `normalizeCompositionDelivery`), and sends the event and the files
// together as one multipart request. The receiver keeps the files only when each matches its declared size
// and sha256.

import { createHash } from "node:crypto";
import { createReadStream, openAsBlob, statSync } from "node:fs";
import path from "node:path";

import {
  normalizeCompositionDelivery,
  type CompositionDeliveryData,
  type CompositionFileRole,
  type DeliveredFile
} from "@miadi/hooks-core";

import { authHeaders, buildCloudEvent, readAnswer, type CloudEvent, type Delivery, type PostOptions } from "./cloudevent";

export const COMPOSITION_DELIVERED_TYPE = "miadi.composition.delivered";

const BY_EXTENSION: Record<string, [string, CompositionFileRole]> = {
  ".md": ["text/markdown", "readme"],
  ".txt": ["text/plain", "other"],
  ".mp4": ["video/mp4", "video"],
  ".mov": ["video/quicktime", "video"],
  ".webm": ["video/webm", "video"],
  ".wav": ["audio/wav", "audio"],
  ".mp3": ["audio/mpeg", "audio"],
  ".m4a": ["audio/mp4", "audio"],
  ".ogg": ["audio/ogg", "audio"],
  ".flac": ["audio/flac", "audio"],
  ".mid": ["audio/midi", "midi"],
  ".midi": ["audio/midi", "midi"],
  ".abc": ["text/vnd.abc", "score"],
  ".pdf": ["application/pdf", "score"],
  ".png": ["image/png", "image"],
  ".jpg": ["image/jpeg", "image"],
  ".jpeg": ["image/jpeg", "image"],
  ".svg": ["image/svg+xml", "image"],
  ".json": ["application/json", "other"]
};

/** A file to deliver: its path, and optionally the role and the name it takes at the receiver. */
export type FileSpec = string | { path: string; role?: CompositionFileRole; name?: string };

export type LocalFile = DeliveredFile & { path: string };

/** Media type and role from the name: `README.md` is the readme, `ACCORDS.md` the chords, `.mp4` a video. */
export function guessFile(name: string): { media_type: string; role: CompositionFileRole } {
  const [media_type, role] = BY_EXTENSION[path.extname(name).toLowerCase()] ?? ["application/octet-stream", "other"];
  if (/^(accords|chords)\b/i.test(name)) return { media_type, role: "chords" };
  if (role === "readme" && !/^readme\b/i.test(name)) return { media_type, role: "other" };
  return { media_type, role };
}

export function sha256File(file: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(file)
      .on("data", (chunk) => hash.update(chunk))
      .on("end", () => resolve(hash.digest("hex")))
      .on("error", reject);
  });
}

/** A relative path is read in the composition's own folder when one is given, else from here. */
export async function describeFile(spec: FileSpec, compositionDir?: string): Promise<LocalFile> {
  const s = typeof spec === "string" ? { path: spec } : spec;
  const full = path.isAbsolute(s.path) ? s.path : path.resolve(compositionDir ?? process.cwd(), s.path);
  const stat = statSync(full);
  if (!stat.isFile()) throw new Error(`${s.path} is not a file`);
  const name = s.name ?? path.basename(full);
  const guess = guessFile(name);
  return { path: full, name, bytes: stat.size, sha256: await sha256File(full), media_type: guess.media_type, role: s.role ?? guess.role };
}

export type CompositionDeliveryInput = {
  episode: number | string;
  purpose: string;
  words?: string;
  composition: CompositionDeliveryData["composition"];
  files: FileSpec[];
  source: string;
  /** Where relative file paths are read: the composition's folder, `$MIADI_COMPOSITION_DIR/<slug>`. */
  compositionDir?: string;
  id?: string;
  time?: string;
};

export type BuiltDelivery = { event: CloudEvent<CompositionDeliveryData>; files: LocalFile[] };

function stamp(date: Date): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${String(date.getUTCFullYear()).slice(2)}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}`;
}

/** Hash the files and build the event. Throws with the receiver's own reason when it would be refused. */
export async function buildCompositionDelivery(input: CompositionDeliveryInput): Promise<BuiltDelivery> {
  const files: LocalFile[] = [];
  for (const spec of input.files) files.push(await describeFile(spec, input.compositionDir));
  const time = input.time ?? new Date().toISOString();
  const event = buildCloudEvent({
    type: COMPOSITION_DELIVERED_TYPE,
    source: input.source,
    id: input.id ?? `${input.composition.slug}-${stamp(new Date(time))}`,
    time,
    data: {
      episode: input.episode,
      purpose: input.purpose,
      ...(input.words ? { words: input.words } : {}),
      composition: input.composition,
      files: files.map(({ name, bytes, sha256, media_type, role }) => ({ name, bytes, sha256, media_type, role }))
    }
  });
  const checked = normalizeCompositionDelivery(event, { received_at: new Date().toISOString() });
  if ("error" in checked) throw new Error(checked.error);
  const data = (checked.envelope.payload as { cloudevent: { data: CompositionDeliveryData } }).cloudevent.data;
  return { event: { ...event, data }, files };
}

/**
 * Send the event and its files in one multipart request: the field `event` holds the CloudEvent, each file
 * is a `file` part under its delivered name. A dry run sends the event alone, so the receiver checks the
 * token and the event and keeps nothing.
 */
export async function deliverComposition(url: string, built: BuiltDelivery, opts: PostOptions = {}): Promise<Delivery> {
  const form = new FormData();
  form.append("event", JSON.stringify(built.event));
  if (!opts.dryRun) {
    for (const f of built.files) form.append("file", await openAsBlob(f.path, { type: f.media_type }), f.name);
  }
  const f = opts.fetch ?? fetch;
  try {
    return await readAnswer(await f(url, { method: "POST", headers: authHeaders(opts), body: form }));
  } catch (error) {
    const code = (error as { cause?: { code?: string } }).cause?.code;
    return { sent: false, reason: code ? `network: ${code}` : "network error" };
  }
}
