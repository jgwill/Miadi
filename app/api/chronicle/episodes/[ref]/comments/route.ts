/**
 * GET /api/chronicle/episodes/{ref}/comments?media=&from=&to=&limit=
 *
 * The comments people published on one episode through the connector
 * (`comment_on_episode`, and the ones a Space published with
 * `append_observation`), each with its author, its date, its text and the
 * media file and position it points at. jgwill/Miadi#1093.
 *
 * Two gates. The episode's own: an episode for the community is not named to
 * a visitor (jgwill/Miadi#712). Then the comments': they are read by a person
 * signed in to Miadi, which is who the connector shows them to. A visitor is
 * answered the episode and no comment.
 */

import { readEpisodeSummary } from "@miadi/episode-vessel";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { COMMENT_READERS, readEpisodeComments } from "@/lib/episode-comments";
import { identityOf } from "@/lib/identity";
import { noStore, resolveEpisodeName, vesselError, vesselOptions, type FilesRouteContext } from "../files/shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

/** A position in seconds from the query, or undefined when the parameter is absent or not one. */
function seconds(value: string | null): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export async function GET(request: Request, context: FilesRouteContext) {
  try {
    const { ref } = await context.params;
    const episode = resolveEpisodeName(ref);
    if (!episode || (await episodeHiddenFromRequest(request, episode))) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404);
    }
    const summary = readEpisodeSummary(episode, vesselOptions());
    const named = { path: summary.episodePath, number: summary.number, title: summary.title };
    const identity = await identityOf(request).catch(() => null);
    if (!identity) return noStore({ episode: named, reader: null, comments: [], readable_by: COMMENT_READERS });

    const query = new URL(request.url).searchParams;
    const media = query.get("media")?.trim() || undefined;
    const found = readEpisodeComments(episode, { media, from_seconds: seconds(query.get("from")), to_seconds: seconds(query.get("to")) });
    const asked = Number(query.get("limit"));
    const limit = Number.isInteger(asked) && asked > 0 ? Math.min(asked, 500) : 200;
    const comments = found.slice(0, limit);
    return noStore({
      episode: named,
      reader: { id: identity.person.id, name: identity.person.name },
      comments,
      count: comments.length,
      total: found.length,
      readable_by: COMMENT_READERS,
    });
  } catch (error) {
    return vesselError(error);
  }
}
