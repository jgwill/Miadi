/**
 * An episode's cover: the image `episode.yaml` names as `cover:` (jgwill/Miadi#743).
 *
 *   GET …/cover   { cover, record, credit }
 *   PUT …/cover   { path } — an image under images/, or null to clear it
 *
 * A write takes the write gate and the role's `edit`; only the `cover:` line changes.
 */

import { readEpisodeSummary, setEpisodeCover } from "@miadi/episode-vessel";
import { mayWrite } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { readMediaRecord } from "@/lib/chronicle-images";
import { callerCapabilities, noStore, resolveEpisodeName, vesselError, vesselOptions } from "../files/shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type CoverContext = { params: Promise<{ ref: string }> };

function view(episode: string) {
  const cover = readEpisodeSummary(episode, vesselOptions()).cover ?? null;
  const record = cover ? readMediaRecord(episode, cover, vesselOptions()) : { record: null, credit: null };
  return { episode, cover, record: record.record, credit: record.credit };
}

export async function GET(request: Request, context: CoverContext) {
  try {
    const { ref } = await context.params;
    const episode = resolveEpisodeName(ref);
    if (!episode || (await episodeHiddenFromRequest(request, episode))) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404);
    }
    return noStore(view(episode));
  } catch (error) {
    return vesselError(error);
  }
}

export async function PUT(request: Request, context: CoverContext) {
  try {
    const { ref } = await context.params;
    const episode = resolveEpisodeName(ref);
    if (!episode) return noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404);
    if (!(await mayWrite(request))) {
      return noStore({ error: "forbidden", message: "this request may not write" }, 403);
    }
    if (!(await callerCapabilities(request)).edit) {
      return noStore({ error: "not_permitted", message: "your role does not edit episode files" }, 403);
    }
    let body: { path?: unknown };
    try {
      body = await request.json();
    } catch {
      return noStore({ error: "invalid_json", message: "request body must be JSON" }, 400);
    }
    if (body?.path !== null && typeof body?.path !== "string") {
      return noStore({ error: "invalid_body", message: "path is an image under images/, or null" }, 400);
    }
    setEpisodeCover(episode, body.path as string | null, vesselOptions());
    return noStore(view(episode));
  } catch (error) {
    return vesselError(error);
  }
}
