/**
 *   POST /api/chronicle/episodes/{ref}/attention   { question, depth?, land? }
 *
 * Adds one open attention item to the episode: what a person said where the episode has no talking
 * circle to say it in (jgwill/Miadi#868, K7d). The gate is the answer door's: a writer, or a person
 * given "Address Episode Attention" (app/api/chronicle/attention/route.ts). The item is written to the
 * episode's attention.json, which is committed; the room's Attention card shows it.
 */
import { ATTENTION_FILE, resolveEpisode } from "@miadi/inquiry-weave";
import { mayWrite, personAccess } from "@/lib/api-access";
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience";
import { ADDRESS_ATTENTION_PERMISSION } from "@/lib/community/permissions";
import { identityOf, may } from "@/lib/identity";
import { landDoorWrite } from "@/lib/chronicle-landing";
import { chronicleRoot } from "@/app/chronicle/lib/getManifest";
import { addAttentionItem, AttentionAddError } from "@/app/chronicle/lib/attentionAdd";
import { errorResponse, noStore, readJsonBody, refOf, type RefRouteContext } from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const NOT_FOUND = { error: "episode_not_found", message: "No episode answers to that reference" };

async function mayAddAttention(request: Request): Promise<Response | null> {
  if (await mayWrite(request)) return null;
  const access = await personAccess(request);
  if (access && (access.tier === "write" || (await may(access.identity, ADDRESS_ATTENTION_PERMISSION)))) return null;
  return noStore(
    { error: "forbidden", message: `Adding attention needs write access or "Address Episode Attention".`, needs: [ADDRESS_ATTENTION_PERMISSION] },
    403,
  );
}

export async function POST(request: Request, context: RefRouteContext) {
  const denied = await mayAddAttention(request);
  if (denied) return denied;
  const read = await readJsonBody(request);
  if ("denied" in read) return read.denied;
  const body = read.body;
  const question = typeof body.question === "string" ? body.question : "";
  const depth = Array.isArray(body.depth) ? body.depth.filter((d): d is string => typeof d === "string") : undefined;
  try {
    const identity = await resolveEpisode(chronicleRoot(), await refOf(context));
    // A community episode is not named to a visitor (jgwill/Miadi#712).
    if (await episodeHiddenFromRequest(request, identity.name)) return noStore(NOT_FOUND, 404);
    const item = await addAttentionItem(identity.dir, { question, ...(depth ? { depth } : {}) });
    const landing = await landDoorWrite({
      door: "POST /api/chronicle/episodes/{ref}/attention",
      episode: identity.name,
      files: [ATTENTION_FILE],
      what: `attention ${item.id} asked`,
      by: (await identityOf(request).catch(() => null))?.person.name,
      land: body.land,
    });
    return noStore({ episode: { path: identity.name, number: identity.number }, item, landing }, 201);
  } catch (error) {
    if (error instanceof AttentionAddError) {
      return noStore({ error: error.code, message: error.message }, error.code === "invalid_question" ? 422 : 409);
    }
    return errorResponse(error);
  }
}
