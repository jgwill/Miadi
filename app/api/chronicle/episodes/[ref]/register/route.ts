/**
 * POST /api/chronicle/episodes/{ref}/register — redeem a registration: put the
 * card on the wheel (idempotent), rewrite the receipt truthfully, land it.
 * Ref: jgwill/Miadi#621.
 */

import { redeemEpisodeRegistration } from "@miadi/inquiry-weave";
import { requireApiAccess } from "@/lib/api-access";
import {
  doorContext,
  errorResponse,
  noStore,
  optionalBoolean,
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
  try {
    const result = await redeemEpisodeRegistration(doorContext(), await refOf(context), {
      land: optionalBoolean(read.body.land, true),
      dryRun: optionalBoolean(read.body.dryRun, false),
    });
    return noStore(result);
  } catch (error) {
    return errorResponse(error);
  }
}
