/**
 * GET /api/chronicle/episodes/{ref} — the five-stage closing proof for one
 * episode, public. Ref: jgwill/Miadi#621.
 */

import { episodeDoorStatus } from "@miadi/inquiry-weave";
import { capabilities, doorContext, errorResponse, noStore, refOf, type RefRouteContext } from "../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request, context: RefRouteContext) {
  try {
    const status = await episodeDoorStatus(doorContext(), await refOf(context));
    return noStore({ capabilities: await capabilities(request), ...status });
  } catch (error) {
    return errorResponse(error);
  }
}
