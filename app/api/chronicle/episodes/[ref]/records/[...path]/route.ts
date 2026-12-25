/**
 * The record beside an image in one vessel: `<image>.yaml` (jgwill/Miadi#743).
 *
 *   GET …/records/<image path>   { record, revision, credit }, record null when there is none
 *   PUT …/records/<image path>   { record, expectedRevision } — expectedRevision null creates
 *                                 it; otherwise it replaces only the revision the writer saw
 *
 * Reads are as public as the room. A write takes the write gate and the role's `edit`,
 * and is committed (`landing`).
 */

import path from "node:path";
import { writeEpisodeMediaRecord } from "@miadi/episode-vessel";
import { mayWrite } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { landDoorWrite } from "@/lib/chronicle-landing";
import { identityOf } from "@/lib/identity";
import { dumpMediaRecord, isImagePath, mergeRecordEdit, readMediaRecord } from "@/lib/chronicle-images";
import {
  callerCapabilities,
  isOutsideTheRoom,
  noStore,
  resolveEpisodeName,
  vesselError,
  vesselOptions,
  type FilesRouteContext,
} from "../../files/shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

async function locate(context: FilesRouteContext) {
  const { ref, path: segments } = await context.params;
  const episode = resolveEpisodeName(ref);
  if (!episode) return { error: noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404) };
  const file = (segments ?? []).map((segment) => decodeURIComponent(segment)).join("/");
  if (!file || !isImagePath(file) || isOutsideTheRoom(file)) {
    return { error: noStore({ error: "not_an_image", message: "name an image of the episode" }, 400) };
  }
  return { episode, file };
}

export async function GET(request: Request, context: FilesRouteContext) {
  try {
    const located = await locate(context);
    if ("error" in located) return located.error;
    if (await episodeHiddenFromRequest(request, located.episode)) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${located.episode}` }, 404);
    }
    return noStore({ episode: located.episode, file: located.file, ...readMediaRecord(located.episode, located.file, vesselOptions()) });
  } catch (error) {
    return vesselError(error);
  }
}

export async function PUT(request: Request, context: FilesRouteContext) {
  try {
    const located = await locate(context);
    if ("error" in located) return located.error;
    const { episode, file } = located;
    if (!(await mayWrite(request))) {
      return noStore({ error: "forbidden", message: "this request may not write" }, 403);
    }
    if (!(await callerCapabilities(request)).edit) {
      return noStore({ error: "not_permitted", message: "your role does not edit episode files" }, 403);
    }
    let body: { record?: unknown; expectedRevision?: unknown; land?: unknown };
    try {
      body = await request.json();
    } catch {
      return noStore({ error: "invalid_json", message: "request body must be JSON" }, 400);
    }
    const expected = body?.expectedRevision;
    if (expected !== null && typeof expected !== "string") {
      return noStore({ error: "invalid_body", message: "expectedRevision is the revision read, or null to create" }, 400);
    }
    const edit = body?.record;
    if (typeof edit !== "object" || edit === null || Array.isArray(edit)) {
      return noStore({ error: "invalid_body", message: "record must be an object" }, 400);
    }
    // The record always names the file it sits beside, and keeps what the
    // server wrote when the image was added (who added it, its digest, its original).
    const media = path.posix.basename(file);
    const current = readMediaRecord(episode, file, vesselOptions());
    const record = mergeRecordEdit(current.record, edit as Record<string, unknown>, media);
    if (!record) return noStore({ error: "invalid_body", message: "record must be an object" }, 400);
    writeEpisodeMediaRecord(episode, file, dumpMediaRecord(record), expected, vesselOptions());
    const landing = await landDoorWrite({
      door: "PUT /api/chronicle/episodes/{ref}/records",
      episode,
      files: [`${file}.yaml`],
      what: `record of ${file}`,
      by: (await identityOf(request).catch(() => null))?.person.name,
      land: body.land,
    });
    return noStore({ episode, file, ...readMediaRecord(episode, file, vesselOptions()), landing });
  } catch (error) {
    return vesselError(error);
  }
}
