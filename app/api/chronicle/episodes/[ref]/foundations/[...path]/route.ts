/**
 *   GET /api/chronicle/episodes/{ref}/foundations/{topic}/…/{file}.md
 *
 * The whole text of one foundation document, for a person who holds
 * `chronicle_foundations_read` (jgwill/Miadi#905, #906). Admins hold it through
 * their role; anyone else only when an admin ticks it for them under /admin →
 * People → Additional permissions.
 *
 * The permission is this route and nothing more. It gives no API tier
 * (`read_public_api` does that, lib/api-access.ts), so the same token is still
 * refused by every route gated by `requireApiAccess`. It is checked on every
 * request against the person's node, so unticking it refuses the next read.
 *
 * Only `.md` files under the episode's `foundations/` are read. The episode
 * must be one this person can see (a hidden episode is 404 like an absent
 * one), and the vessel resolves the path: no `..`, no hidden segment, no
 * symlink, no file outside the vessel, 512 KiB at most. The room's own file
 * door (`../files/[...path]`) keeps its public reads unchanged.
 */

import { readEpisodeText } from "@miadi/episode-vessel";
import { requireIdentity } from "@/lib/identity";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { FOUNDATIONS_READ_PERMISSION } from "@/lib/community/permissions";
import { noStore, resolveEpisodeName, vesselError, vesselOptions } from "../../files/shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

type Context = { params: Promise<{ ref: string; path: string[] }> };

export async function GET(request: Request, context: Context) {
  const gate = await requireIdentity(request, { permission: FOUNDATIONS_READ_PERMISSION });
  if (gate.response) return gate.response;
  try {
    const { ref, path: segments } = await context.params;
    const episode = resolveEpisodeName(ref);
    if (!episode || (await episodeHiddenFromRequest(request, episode))) {
      return noStore({ error: "episode_not_found", message: `No episode answers to ${decodeURIComponent(ref)}` }, 404);
    }
    const parts = (segments ?? []).map((s) => decodeURIComponent(s));
    const file = ["foundations", ...parts].join("/");
    if (parts.length < 2 || !file.toLowerCase().endsWith(".md")) {
      return noStore({ error: "unsupported", message: "Only a foundation's Markdown documents are read here: foundations/<topic>/<file>.md" }, 415);
    }
    const text = readEpisodeText(episode, file, vesselOptions());
    return noStore({ episode, file, ...text });
  } catch (error) {
    return vesselError(error);
  }
}
