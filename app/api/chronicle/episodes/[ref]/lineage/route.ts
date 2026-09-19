/**
 * POST /api/chronicle/episodes/{ref}/lineage — author one episode→episode edge
 * in the manifest and on the wheel, then land it. Ref: jgwill/Miadi#621.
 */

import { authorEpisodeLineage, type LineageEdgeRequest } from "@miadi/inquiry-weave";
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
    const result = await authorEpisodeLineage(doorContext(), await refOf(context), {
      field: body.field as LineageEdgeRequest["field"],
      to: typeof body.to === "string" ? body.to : "",
      relation: typeof body.relation === "string" ? body.relation : "",
      reverse: optionalString(body.reverse),
      land: optionalBoolean(body.land, true),
      dryRun: optionalBoolean(body.dryRun, false),
    });
    return noStore(result);
  } catch (error) {
    return errorResponse(error);
  }
}
