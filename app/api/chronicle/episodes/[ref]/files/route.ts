/**
 * GET /api/chronicle/episodes/{ref}/files — what is in one vessel.
 *
 * Names and kinds only, never content. Public, because the room that shows it
 * is public. Ref: jgwill/Miadi#653.
 */

import { listEpisodeFiles, readEpisodeSummary } from "@miadi/episode-vessel";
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
} from "./shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: FilesRouteContext) {
  try {
    const { ref } = await context.params;
    const episode = resolveEpisodeName(ref);
    if (!episode) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404);
    }
    // An episode for the community is not on a visitor's shelf (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, episode)) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404);
    }

    const options = vesselOptions();
    const summary = readEpisodeSummary(episode, options);
    // Capture bundles have their own surface and their own package; they must
    // not consume the listing cap here.
    const exchange = (await requestExchangeFrom(request, episode)) === FROM_THE_START;
    const files = listEpisodeFiles(episode, {
      ...options,
      include: (relativePath) => !isOutsideTheRoom(relativePath) && (exchange || !isExchangeFile(relativePath)),
    });

    return noStore({
      episode: {
        path: summary.episodePath,
        number: summary.number,
        numberLabel: summary.numberLabel,
        title: summary.title,
        date: summary.date,
      },
      files,
      count: files.length,
      capabilities: await callerCapabilities(request),
    });
  } catch (error) {
    return vesselError(error);
  }
}
