/**
 * One file in one vessel.
 *
 *   GET  …/files/<path>   text with its revision; media by byte range; an
 *                         image inline; a document as a download, never inline
 *   PUT  …/files/<path>   revision-guarded write, 409 with what is on disk
 *   POST …/files/images/<name>   a new image, its bytes as the body; never
 *                         replaces one (409), checked against its signature;
 *                         stored as WebP 90 without metadata, with a record
 *                         beside it (?role=&alt=&caption=&origin=&tool=&made_by=…)
 *
 * What a PUT or a POST writes is committed, and `landing` says so (jgwill/Miadi#1229).
 *
 * Ref: jgwill/Miadi#653, jgwill/Miadi#735.
 */

import { createReadStream } from "node:fs";
import { Readable } from "node:stream";
import path from "node:path";
import {
  EpisodePathError,
  fileKind,
  imageSignatureMatches,
  isEpisodeImageWritable,
  isEpisodeTextEditable,
  MAX_IMAGE_BYTES,
  readEpisodeText,
  resolveEpisodeFile,
  writeEpisodeImage,
  writeEpisodeText,
} from "@miadi/episode-vessel";
import { mayWrite } from "@/lib/api-access";
import { identityOf } from "@/lib/identity";
import { landDoorWrite } from "@/lib/chronicle-landing";
import { dumpMediaRecord, prepareEpisodeImage, recordForUpload, storedNameCandidates } from "@/lib/chronicle-images";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { FROM_THE_START, requestExchangeFrom } from "@/lib/private-exchange";
import {
  callerCapabilities,
  isExchangeFile,
  isOutsideTheRoom,
  noStore,
  resolveEpisodeName,
  vesselError,
  vesselOptions,
  type FilesRouteContext,
} from "../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const MEDIA_TYPES: Record<string, string> = {
  ".m4a": "audio/mp4", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".opus": "audio/opus",
  ".aac": "audio/aac", ".amr": "audio/amr", ".ogg": "audio/ogg", ".mid": "audio/midi",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mov": "video/quicktime",
};

const DOCUMENT_TYPES: Record<string, string> = {
  ".html": "text/html", ".htm": "text/html", ".pdf": "application/pdf", ".csv": "text/csv",
  ".svg": "image/svg+xml",
};

const IMAGE_TYPES: Record<string, string> = {
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp",
  ".gif": "image/gif", ".avif": "image/avif",
};

function parseRange(value: string | null, size: number): { start: number; end: number } | null {
  const match = /^bytes=(\d*)-(\d*)$/.exec(value ?? "");
  if (!match || (!match[1] && !match[2])) return null;
  let start: number;
  let end: number;
  if (!match[1]) {
    const suffix = Number.parseInt(match[2]!, 10);
    if (!Number.isInteger(suffix) || suffix <= 0) return null;
    start = Math.max(0, size - suffix);
    end = size - 1;
  } else {
    start = Number.parseInt(match[1], 10);
    end = match[2] ? Number.parseInt(match[2], 10) : size - 1;
  }
  if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= size || end < start) {
    return null;
  }
  return { start, end: Math.min(end, size - 1) };
}

async function locate(context: FilesRouteContext) {
  const { ref, path: segments } = await context.params;
  const episode = resolveEpisodeName(ref);
  if (!episode) return { error: noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404) };
  const file = (segments ?? []).map((segment) => decodeURIComponent(segment)).join("/");
  if (!file) return { error: noStore({ error: "no_file", message: "name a file inside the episode" }, 400) };
  return { episode, file };
}

export async function GET(request: Request, context: FilesRouteContext) {
  try {
    const located = await locate(context);
    if ("error" in located) return located.error;
    const { episode, file } = located;
    const options = vesselOptions();
    // An episode for the community is not on a visitor's shelf (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, episode)) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${episode}` }, 404);
    }

    const resolved = resolveEpisodeFile(episode, file, options);
    // Judge the resolved location, not the spelling: `a/../ceremonies/x` is
    // still a ceremony's file.
    const inside = path.relative(path.join(/*turbopackIgnore: true*/ options.root, episode), resolved.path).split(path.sep).join("/");
    if (isOutsideTheRoom(inside) && !(await mayWrite(request))) {
      return noStore({ error: "not_in_the_room", message: "Ceremony notes and captures are not part of the episode room." }, 404);
    }
    // A drawing's marks are what a person and the seat said to each other (jgwill/Miadi#1367). The file holds
    // them from the first one, and a seat reads from one moment on, at the drawing (jgwill/Miadi#1427).
    if (isExchangeFile(inside) && (await requestExchangeFrom(request, episode)) !== FROM_THE_START) {
      return noStore({ error: "not_in_the_room", message: "A drawing's marks are read on the drawing, by the people its conversation opens to." }, 404);
    }
    const kind = fileKind(resolved.path);
    const extension = path.extname(resolved.path).toLowerCase();

    if (kind === "text") {
      const text = readEpisodeText(episode, file, options);
      return noStore({
        episode,
        file,
        ...text,
        editable: isEpisodeTextEditable(file),
        capabilities: await callerCapabilities(request),
      });
    }

    // A document is handed over as an attachment with nosniff. A vessel's HTML
    // is agent-written; rendering it in this origin would give it the reader's
    // own authority (jgwill/Miadi#652).
    if (kind === "document") {
      const stream = Readable.toWeb(createReadStream(resolved.path)) as ReadableStream;
      return new Response(stream, {
        headers: {
          "content-type": DOCUMENT_TYPES[extension] ?? "application/octet-stream",
          "content-length": String(resolved.stat.size),
          "content-disposition": `attachment; filename="${path.basename(resolved.path).replace(/"/g, "")}"`,
          "x-content-type-options": "nosniff",
          "cache-control": "no-store",
        },
      });
    }

    // A raster image cannot run script, so it is shown inline. nosniff holds
    // the browser to the type named here; the vessel accepted the bytes only
    // when they began like that type (jgwill/Miadi#735).
    if (kind === "image") {
      const stream = Readable.toWeb(createReadStream(resolved.path)) as ReadableStream;
      return new Response(stream, {
        headers: {
          "content-type": IMAGE_TYPES[extension] ?? "application/octet-stream",
          "content-length": String(resolved.stat.size),
          "x-content-type-options": "nosniff",
          "content-security-policy": "default-src 'none'; sandbox",
          "cache-control": "private, max-age=300",
        },
      });
    }

    if (kind !== "media") {
      return noStore({ error: "unreadable_kind", message: "that file is not one this vessel serves" }, 415);
    }

    const size = resolved.stat.size;
    const type = MEDIA_TYPES[extension] ?? "application/octet-stream";
    const range = parseRange(request.headers.get("range"), size);
    if (!request.headers.get("range")) {
      const stream = Readable.toWeb(createReadStream(resolved.path)) as ReadableStream;
      return new Response(stream, {
        headers: {
          "content-type": type,
          "content-length": String(size),
          "accept-ranges": "bytes",
          "cache-control": "private, max-age=60",
        },
      });
    }
    if (!range) {
      return new Response(null, { status: 416, headers: { "content-range": `bytes */${size}` } });
    }
    const stream = Readable.toWeb(createReadStream(resolved.path, range)) as ReadableStream;
    return new Response(stream, {
      status: 206,
      headers: {
        "content-type": type,
        "content-range": `bytes ${range.start}-${range.end}/${size}`,
        "content-length": String(range.end - range.start + 1),
        "accept-ranges": "bytes",
        "cache-control": "private, max-age=60",
      },
    });
  } catch (error) {
    return vesselError(error);
  }
}

export async function PUT(request: Request, context: FilesRouteContext) {
  try {
    const located = await locate(context);
    if ("error" in located) return located.error;
    const { episode, file } = located;

    // Two checks, and neither replaces the other: the gate says this request may
    // write at all, the capability says this person's role may edit a vessel
    // file. `Permission` is a closed union in the identity suite, so the
    // capability cannot live there — see jgwill/Miadi#653.
    if (!(await mayWrite(request))) {
      return noStore({ error: "forbidden", message: "this request may not write" }, 403);
    }
    const capabilities = await callerCapabilities(request);
    if (!capabilities.edit) {
      return noStore({ error: "not_permitted", message: "your role does not edit episode files" }, 403);
    }

    let body: { content?: unknown; expectedRevision?: unknown; land?: unknown };
    try {
      body = await request.json();
    } catch {
      return noStore({ error: "invalid_json", message: "request body must be JSON" }, 400);
    }
    if (typeof body?.content !== "string" || typeof body?.expectedRevision !== "string") {
      return noStore(
        { error: "invalid_body", message: "content and expectedRevision are required" },
        400,
      );
    }

    const written = writeEpisodeText(episode, file, body.content, body.expectedRevision, vesselOptions());
    const landing = await landDoorWrite({
      door: "PUT /api/chronicle/episodes/{ref}/files",
      episode,
      files: [file],
      what: `${file} edited`,
      by: (await identityOf(request).catch(() => null))?.person.name,
      land: body.land,
    });
    return noStore({ episode, file, ...written, editable: true, capabilities, landing });
  } catch (error) {
    return vesselError(error);
  }
}

/** The body, or null as soon as it passes `limit` bytes: nothing larger is held in memory. */
async function readCapped(request: Request, limit: number): Promise<Uint8Array | null> {
  const declared = Number.parseInt(request.headers.get("content-length") ?? "", 10);
  if (Number.isFinite(declared) && declared > limit) return null;
  if (!request.body) return new Uint8Array();
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.byteLength;
  }
  return bytes;
}

/**
 * Add a new image to the vessel. The same two checks as PUT: the gate says this
 * request may write, the role's `upload` capability says this person may add
 * an artefact. The vessel decides the rest: only under images/, never over an
 * existing file, and only bytes that begin like the extension's image.
 */
export async function POST(request: Request, context: FilesRouteContext) {
  try {
    const located = await locate(context);
    if ("error" in located) return located.error;
    const { episode, file } = located;

    if (!(await mayWrite(request))) {
      return noStore({ error: "forbidden", message: "this request may not write" }, 403);
    }
    const capabilities = await callerCapabilities(request);
    if (!capabilities.upload) {
      return noStore({ error: "not_permitted", message: "your role does not add files to an episode" }, 403);
    }
    // Refuse a path before reading up to 25 MiB of body for it.
    if (!isEpisodeImageWritable(file)) {
      return noStore({ error: "NOT_WRITABLE", message: "Images are added under images/ as png, jpg, jpeg, webp, gif or avif" }, 400);
    }
    const bytes = await readCapped(request, MAX_IMAGE_BYTES);
    if (!bytes) {
      return noStore({ error: "TOO_LARGE", message: `An image must be ${MAX_IMAGE_BYTES / 1024 / 1024} MiB or smaller` }, 413);
    }
    // The name is a claim and the first bytes are the evidence: checked before
    // any decoder sees them, so a TIFF called .jpg never reaches libvips.
    if (!imageSignatureMatches(bytes, path.extname(file).toLowerCase())) {
      return noStore({ error: "NOT_AN_IMAGE", message: `The bytes are not a ${path.extname(file).slice(1)} image` }, 400);
    }
    // Stored as WebP 90 without metadata (a GIF as received); the record beside
    // it keeps the original's size and digest, and who added it (jgwill/Miadi#743, D7).
    const query = new URL(request.url).searchParams;
    const stored = await prepareEpisodeImage(file, bytes);
    const identity = await identityOf(request).catch(() => null);
    // The conversion chose the stored name, so a taken one is numbered here
    // rather than refused: two phones' `image.png` become image.webp, image-2.webp.
    const candidates = stored.file === file ? [file] : storedNameCandidates(stored.file);
    for (const candidate of candidates) {
      const record = recordForUpload({ ...stored, file: candidate }, query, identity?.person.name);
      try {
        const added = writeEpisodeImage(episode, candidate, stored.bytes, {
          ...vesselOptions(),
          recordText: dumpMediaRecord(record),
        });
        const landing = await landDoorWrite({
          door: "POST /api/chronicle/episodes/{ref}/files/images",
          episode,
          files: [added.relativePath, `${added.relativePath}.yaml`],
          what: `image ${added.relativePath}`,
          by: identity?.person.name,
          land: query.get("land") === "false" ? false : undefined,
        });
        return noStore({ episode, file: added, record, capabilities, landing }, 201);
      } catch (error) {
        if (error instanceof EpisodePathError && error.code === "EXISTS" && candidate !== candidates[candidates.length - 1]) continue;
        throw error;
      }
    }
    return noStore({ error: "EXISTS", message: `${file} is taken` }, 409);
  } catch (error) {
    return vesselError(error);
  }
}
