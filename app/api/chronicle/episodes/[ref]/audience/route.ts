/**
 * POST /api/chronicle/episodes/{ref}/audience  { audience: "public" | "community" }
 *
 * Declares who an episode is for: anyone who reaches the chronicle, or the
 * community signed in at /me. Writes the `audience:` line of the episode's
 * `episode.yaml` through @miadi/episode-vessel and nothing else,
 * and commits it (`landing`). Admins only:
 * deciding an episode is ready for the public is the operator's act.
 * Ref: jgwill/Miadi#712.
 */

import { isEpisodeAudience, writeEpisodeAudience } from "@miadi/episode-vessel";
import { requireApiAccess } from "@/lib/api-access";
import { landDoorWrite } from "@/lib/chronicle-landing";
import { identityOf } from "@/lib/identity";
import { noStore, resolveEpisodeName, vesselError, vesselOptions } from "../files/shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ ref: string }> }) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;

  const { ref } = await context.params;
  const episode = resolveEpisodeName(ref);
  if (!episode) return noStore({ error: "episode_not_found", message: `No episode answers to ${ref}` }, 404);

  let body: { audience?: unknown; land?: unknown };
  try {
    body = await request.json();
  } catch {
    return noStore({ error: "invalid_json", message: "request body must be JSON" }, 400);
  }
  if (!isEpisodeAudience(body?.audience)) {
    return noStore({ error: "invalid_audience", message: "audience must be public or community" }, 400);
  }

  try {
    const written = writeEpisodeAudience(episode, body.audience, vesselOptions());
    const landing = await landDoorWrite({
      door: "POST /api/chronicle/episodes/{ref}/audience",
      episode,
      files: ["episode.yaml"],
      what: `audience ${body.audience}`,
      by: (await identityOf(request).catch(() => null))?.person.name,
      land: body.land,
    });
    return noStore({ episode, ...written, landing });
  } catch (error) {
    return vesselError(error);
  }
}
