/**
 * A finished piece of media enters an episode (jgwill/Miadi#1390).
 *
 *   POST { dry_run: true, …piece }   what would be written, and every reason to refuse; whoever reads the episode
 *   POST { …piece }                  a person with the write tier approves: answers the signed delivery
 *   PUT  bytes, X-Miadi-Delivery     the approved bytes: checked, stored by the media door, recorded, committed, pushed
 *
 * `piece` is { target, title, sha256, bytes, mime_type, nature: "rendering", file_name?, requested_by?, request? }, and
 * `target` is { kind: "piece", name? } or { kind: "film_version", film, version }. One record is written, never both:
 * `film.json` for a film's version, `media:` in `episode.yaml` for another piece. Nothing here creates a share or
 * changes who reads an episode. A private recording is refused by its bytes at each of the three, whatever its name.
 */

import { attachEpisodeMedia, checkEpisodeMedia, resolveDoorEpisode, type EpisodeMediaInput, type EpisodeMediaResult, type MediaTarget, type PrivateMediaInput } from "@miadi/inquiry-weave";
import { forbidden, personAccess, tierOfIdentity } from "@/lib/api-access";
import { episodeHiddenFromRequest, hiddenFrom, requestIsSignedIn } from "@/lib/chronicle-audience";
import { identityOfPerson } from "@/lib/identity";
import { DELIVERY_GRANT_MS, DeliveryError, approveDelivery, maxDeliveryBytes, readDelivery, receiveApproved, refuseByName, refusePrivateDelivery, storeInMediaDoor } from "@/lib/media-delivery";
import { doorContext, errorResponse, noStore, optionalString, readJsonBody, refOf, type RefRouteContext } from "../../shared";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const text = (v: unknown, max: number): string | undefined => optionalString(v)?.replace(/\s+/g, " ").slice(0, max);

function failed(error: unknown) {
  if (error instanceof DeliveryError) return noStore({ error: error.code, message: error.message, ...(error.detail ? { detail: error.detail } : {}) }, error.status);
  return errorResponse(error);
}

function targetOf(value: unknown): MediaTarget {
  const t = (value && typeof value === "object" ? value : {}) as Record<string, unknown>;
  if (t.kind === "film_version" && optionalString(t.film) && optionalString(t.version)) return { kind: "film_version", film: optionalString(t.film)!, version: optionalString(t.version)! };
  if (t.kind === "piece") return { kind: "piece", ...(optionalString(t.name) ? { name: optionalString(t.name)! } : {}) };
  throw new DeliveryError(422, "invalid_media", 'target is { kind: "piece", name? } or { kind: "film_version", film, version }.');
}

/** The piece, once nothing in the question refuses it, and what its bytes are compared by. It reads no file: that comes after the asker's right. */
function pieceOf(body: Record<string, unknown>): { media: EpisodeMediaInput; asked: PrivateMediaInput } {
  const target = targetOf(body.target);
  const title = optionalString(body.title) ?? "";
  const names = [body.file_name, title, target.kind === "piece" ? target.name : undefined].map((n) => optionalString(n));
  const bytes = Number(body.bytes);
  const sha256 = optionalString(body.sha256) ?? "";
  const asked = { nature: body.nature, names, sha256, bytes };
  refuseByName(asked);
  if (bytes > maxDeliveryBytes()) throw new DeliveryError(413, "too_large", `The piece is ${bytes} bytes, and at most ${maxDeliveryBytes()} are delivered this way. An agent on the factory's host stores a larger one.`, { max_bytes: maxDeliveryBytes() });
  const media = { target, title, sha256, bytes, mime_type: (optionalString(body.mime_type) ?? "").split(";")[0]!.trim().toLowerCase() };
  checkEpisodeMedia(media);
  return { media, asked };
}

const doorBase = () => (process.env.MIADI_MEDIA_DOOR_URL ?? "https://media.sanctuaireagentique.com").replace(/\/+$/, "");
const answerOf = (r: EpisodeMediaResult) => ({
  episode: r.episode,
  record: r.file,
  address: r.address,
  open: `${doorBase()}/${r.opens}`,
  already: r.already,
  ...(r.landing ? { commit: { state: r.landing.commit.state, ...(r.landing.commit.sha ? { sha: r.landing.commit.sha } : {}) }, push: { state: r.landing.push.state } } : {}),
});

export async function POST(request: Request, context: RefRouteContext) {
  try {
    const dry = await readJsonBody(request);
    if (!(await requestIsSignedIn(request))) return noStore({ error: "Unauthorized", message: "Sign in to Miadi to deliver a piece to an episode." }, 401);
    if ("denied" in dry) return dry.denied;
    const { body } = dry;
    const door = doorContext();
    const identity = await resolveDoorEpisode(door, await refOf(context));
    if (await episodeHiddenFromRequest(request, identity.name)) return noStore({ error: "episode_not_found", message: "No episode answers to that reference" }, 404);
    const { media, asked } = pieceOf(body);

    if (body.dry_run === true) {
      await refusePrivateDelivery(asked, door.chronicleRoot);
      const plan = await attachEpisodeMedia(door, identity.name, media, { dryRun: true });
      // Whether the episode's page, which will name the piece, is read without a sign-in.
      return noStore({ ...answerOf(plan), dry_run: true, visitors: !hiddenFrom(false, identity.name), max_bytes: maxDeliveryBytes() });
    }

    // An approval is a person's: neither the shared tokens nor a call from this host stands for one.
    const access = await personAccess(request);
    if (!access) return noStore({ error: "person_required", message: "A person approves a delivery, signed in as themselves." }, 403);
    // Not `episode_hold_media`: that permission is for describing an episode's images and choosing its cover.
    if (access.tier !== "write") return forbidden(access, true);
    const approver = { id: access.identity.person.id, name: access.identity.person.name };
    const approved: EpisodeMediaInput = { ...media, approved_by: approver.name, ...(text(body.requested_by, 200) ? { requested_by: text(body.requested_by, 200)! } : {}), ...(text(body.request, 200) ? { request: text(body.request, 200)! } : {}) };
    await refusePrivateDelivery(asked, door.chronicleRoot);
    const plan = await attachEpisodeMedia(door, identity.name, approved, { dryRun: true });
    const exp = Date.now() + DELIVERY_GRANT_MS;
    return noStore({ ...answerOf(plan), delivery: approveDelivery({ episode: identity.name, media: approved, approver, exp }), expires_at: new Date(exp).toISOString() }, 201);
  } catch (error) {
    return failed(error);
  }
}

export async function PUT(request: Request, context: RefRouteContext) {
  try {
    const grant = readDelivery(request.headers.get("x-miadi-delivery"));
    const door = doorContext();
    const identity = await resolveDoorEpisode(door, await refOf(context));
    if (identity.name !== grant.episode) throw new DeliveryError(403, "delivery_refused", "The approval names another episode.");
    // The person may have lost the right since: an approval does not outlive it.
    const approver = await identityOfPerson(grant.approver.id);
    if (!approver || (await tierOfIdentity(approver)) !== "write") throw new DeliveryError(403, "approver_lost_access", `${grant.approver.name} approved this and may no longer write in an episode. Ask again.`);

    // Every refusal the episode's record can give comes before a byte is read, and a piece it already holds needs none.
    const plan = await attachEpisodeMedia(door, identity.name, grant.media, { dryRun: true });
    if (plan.already) {
      const settled = await attachEpisodeMedia(door, identity.name, grant.media);
      await request.body?.cancel().catch(() => undefined);
      return noStore(answerOf(settled));
    }
    // Something recorded since the approval may be this very file.
    await refusePrivateDelivery({ nature: "rendering", names: [grant.media.title], sha256: grant.media.sha256, bytes: grant.media.bytes }, door.chronicleRoot);
    const declared = Number(request.headers.get("content-length") ?? NaN);
    if (Number.isFinite(declared) && declared !== grant.media.bytes) throw new DeliveryError(422, "size_mismatch", `${declared} bytes are announced, and ${grant.media.bytes} were approved. Nothing was read.`, { approved: grant.media.bytes, received: declared });

    const file = await receiveApproved(request.body, grant.media);
    try {
      await storeInMediaDoor(file.path, grant);
    } finally {
      await file.remove();
    }
    try {
      return noStore(answerOf(await attachEpisodeMedia(door, identity.name, grant.media)), 201);
    } catch (error) {
      // Stored and not written in the episode: the same bytes sent again keep one object and finish the record.
      const said = await failed(error).json();
      return noStore({ ...said, stored: plan.address, next: "The piece is stored and the episode does not name it yet. Send the same file again to finish." }, 409);
    }
  } catch (error) {
    return failed(error);
  }
}
