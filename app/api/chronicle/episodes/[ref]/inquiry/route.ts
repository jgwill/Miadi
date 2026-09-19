/**
 * POST /api/chronicle/episodes/{ref}/inquiry — relate and sync an inquiry
 * artefact that already exists on the server's shelf (by bare directory name),
 * register the weave on the wheel, and land the copy. The artefact-side writes
 * live in another repository and are reported, not committed, by this door.
 * Ref: jgwill/Miadi#621.
 */

import { weaveEpisodeInquiry } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import {
  doorContext,
  errorResponse,
  noStore,
  optionalBoolean,
  optionalString,
  readJsonBody,
  refOf,
  type RefRouteContext,
} from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await requireApiAccess(request, { write: true });
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  try {
    const result = await weaveEpisodeInquiry(doorContext(), await refOf(context), {
      artefact: typeof body.artefact === "string" ? body.artefact : "",
      issue: optionalString(body.issue),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result);
  } catch (error) {
    return errorResponse(error);
  }
}
