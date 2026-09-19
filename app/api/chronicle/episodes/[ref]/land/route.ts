/**
 * POST /api/chronicle/episodes/{ref}/land — commit (path-limited to the vessel
 * files) and push an episode that exists on disk. The recovery verb for a
 * vessel some tool left uncommitted or unpushed. Ref: jgwill/Miadi#621.
 */

import { landEpisode } from "@miadi/inquiry-weave";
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
  try {
    const result = await landEpisode(doorContext(), await refOf(context), {
      subject: optionalString(read.body.subject),
      body: optionalString(read.body.body),
      dryRun: optionalBoolean(read.body.dryRun, false),
      push: optionalBoolean(read.body.push, true),
    });
    return noStore(result);
  } catch (error) {
    return errorResponse(error);
  }
}
