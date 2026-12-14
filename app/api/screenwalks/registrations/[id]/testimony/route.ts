// POST /api/screenwalks/registrations/<id>/testimony   multipart: media=<recording>, expected_revision, seconds?
//
// A person records themselves, in audio or video, about the open proposal: what they want changed, or why they
// approve. The recording is kept in the screenwalk's testimony folder, with its size and sha256 in the
// registration, and landed in the chronicle with it. It can then be named with a decision. A reviewer's act
// (`screenwalk_review`, a steward, or a facilitator of a circle of the episode), from the page under the
// person's own sign-in. jgwill/Miadi#1016.
import { randomUUID } from "node:crypto"
import { noStore, refusedAsNotThePage } from "@/app/explorer/lib/access"
import { identityOf } from "@/lib/identity"
import { schedulePublish } from "@/lib/screenwalk-review-publish"
import {
  actorOf,
  findRegistration,
  landRegistration,
  MAX_TESTIMONY_BYTES,
  registrationErrorResponse,
  registryRights,
  saveRegistration,
  storeTestimony,
} from "@/lib/screenwalk-registry"
import { addTestimony } from "@/packages/episodic-memory-schema/src/screenwalk-registration"
import path from "node:path"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type Context = { params: Promise<{ id: string }> }

export async function POST(request: Request, { params }: Context) {
  const identity = await identityOf(request).catch(() => null)
  if (!identity) return noStore({ error: "unauthorized", message: "Sign in first." }, 401)
  const notThePage = refusedAsNotThePage(request)
  if (notThePage) return notThePage
  const found = findRegistration((await params).id)
  if (!found) return noStore({ error: "not_found", message: "No screenwalk registration answers to that id." }, 404)
  const rights = await registryRights(identity, found.episodeFolder)
  if (!rights.reviewer) return noStore({ error: "forbidden", message: "Recording about a screenwalk's names takes the right to review them." }, 403)
  if (Number(request.headers.get("content-length") ?? 0) > MAX_TESTIMONY_BYTES + 1_000_000) return noStore({ error: "too_large", message: "A recording kept here is 200 MB at most." }, 413)
  const form = await request.formData().catch(() => null)
  const media = form?.get("media")
  if (!form || !(media instanceof Blob)) return noStore({ error: "bad_request", message: "Send the recording as the form field media." }, 400)
  const expected = Number(form.get("expected_revision"))
  if (!Number.isInteger(expected) || expected < 1) return noStore({ error: "bad_request", message: "Name the revision you read: expected_revision." }, 400)
  if (expected !== found.record.revision) return noStore({ error: "conflict", message: `The registration changed since it was read: revision ${found.record.revision}, not ${expected}. Read it again.` }, 409)
  const round = found.record.rounds[found.record.rounds.length - 1]?.round ?? 1
  const seconds = Number(form.get("seconds"))
  let stored: string | null = null
  try {
    const testimony = storeTestimony(found, {
      id: randomUUID(),
      bytes: Buffer.from(await media.arrayBuffer()),
      mime: media.type || String(form.get("mime") ?? ""),
      by: actorOf(identity),
      round,
      ...(Number.isFinite(seconds) && seconds > 0 ? { seconds } : {}),
      at: new Date(),
    })
    stored = path.join(found.episodeDir, testimony.file)
    const next = addTestimony(found.record, testimony, expected)
    const file = saveRegistration(found.episodeDir, next, expected)
    const landing = await landRegistration([file, stored], `screenwalk ${next.screenwalk}: ${identity.person.name} recorded ${testimony.kind} about round ${round}`)
    schedulePublish(next, `${identity.person.name} recorded ${testimony.kind} about round ${round}`)
    return noStore({ testimony, revision: next.revision, landing }, 201)
  } catch (error) {
    return registrationErrorResponse(error)
  }
}
