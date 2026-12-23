/**
 * POST /api/chronicle/episodes/audience  { episodes, set?, because?, confirm?, dryRun? }
 *
 * Who can read each episode. Without `set` it reads. With `set` and `because`
 * it writes `episode.yaml`, commits and pushes. Opening an episode to the public
 * takes two calls: the first writes nothing and answers with the files a visitor
 * would see and a code, the second carries that code.
 *
 * The switch on an episode's page keeps its own door, `{ref}/audience`.
 * Ref: jgwill/Miadi#950.
 */

import { episodeAudience } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import { doorContext, errorResponse, noStore, optionalBoolean, optionalString, readJsonBody } from "../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request) {
  const denied = await requireApiAccess(request);
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const { body } = read;
  if (body.set !== undefined) {
    const refused = await requireApiAccess(request, { write: true });
    if (refused) return refused;
  }
  const episodes = Array.isArray(body.episodes) ? body.episodes.filter((ref): ref is string => typeof ref === "string") : [];
  try {
    return noStore(
      await episodeAudience(doorContext(), episodes, {
        // As sent: a value that is not an audience is refused, never read as absent.
        set: body.set as string | undefined,
        because: optionalString(body.because),
        confirm: optionalString(body.confirm),
        dryRun: optionalBoolean(body.dryRun, false),
      }),
    );
  } catch (error) {
    return errorResponse(error);
  }
}
