/**
 * Iggy's Portal, server side: the Discovery log (jgwill/Miadi#1242) kept beside a screenwalk registration as an
 * append-only event log, read and appended where the registration lives (`captures/screenwalk-<id>/`), and landed in
 * the chronicle by path as the registry lands its own writes (`landRegistration`). The rules are the pure module's
 * (`packages/episodic-memory-schema/src/screenwalk-portal.ts`); this file holds who may act, and the files.
 *
 * Who may read and act: whoever may read the registration itself (a steward, a reviewer, a facilitator of a circle
 * of its episode) and the person who registered it. No new permission is made here: the permission questions of
 * jgwill/Miadi#1242 (screenwalk_steward, screenwalk_review) are recorded there, not ruled.
 *
 * Server only. Parent: jgwill/Miadi#1239.
 */

import fs from "node:fs"
import path from "node:path"
import { NextResponse } from "next/server"
import { identityOf, type Identity } from "@/lib/identity"
import {
  actorOf,
  findRegistration,
  globalRights,
  identityGate,
  isRegistrant,
  landRegistration,
  listRegistrations,
  registrationErrorResponse,
  rightsFor,
  type FoundRegistration,
  type Landing,
} from "@/lib/screenwalk-registry"
import { PortalError, capacityOf, parseEventLog, type ActContext, type PortalActor } from "@/packages/episodic-memory-schema/src/screenwalk-portal"

const NO_STORE = { "cache-control": "no-store" }

export function portalJson(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: NO_STORE })
}

/** A file of the portal, beside the registration: `captures/screenwalk-<id>/<name>`. */
export function portalFile(found: Pick<FoundRegistration, "file">, name: string): string {
  return path.join(path.dirname(found.file), name)
}

/** The events of one log; none when the file does not exist yet. A line that does not parse is refused. */
export function readLog<T>(file: string): T[] {
  let content: string
  try {
    content = fs.readFileSync(file, "utf8")
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return []
    throw error
  }
  return parseEventLog<T>(content, path.basename(file))
}

/** Append events, one line each. Never rewrites a line already written. */
export function appendLog(file: string, events: object[]): void {
  if (!events.length) return
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.appendFileSync(file, events.map((e) => `${JSON.stringify(e)}\n`).join(""))
}

/** The actor of an act: the registry's actor, marked an agent when the token's being is an agent. */
export function portalActor(identity: Identity, agent?: unknown): PortalActor {
  const actor = actorOf(identity, agent) as PortalActor
  const being = (identity.person as { being?: string }).being
  return actor.kind === "person" && being === "agent" ? { ...actor, kind: "agent" } : actor
}

export interface PortalRights {
  steward: boolean
  reviewer: boolean
  registrant: boolean
  /** Reads the walk's portal records and acts on them. */
  may: boolean
}

export type PortalAccess =
  | { identity: Identity; found: FoundRegistration; rights: PortalRights; response?: undefined }
  | { response: NextResponse }

/**
 * Who asks, about which walk, with which rights. A write goes through the entry door's token checks (a token in a
 * header, or the sign-in cookie from the page only). A walk the identity may not read answers 404, as the registry does.
 */
export async function portalAccess(request: Request, id: string, options: { write: boolean }): Promise<PortalAccess> {
  let identity: Identity
  let global: Awaited<ReturnType<typeof globalRights>>
  if (options.write) {
    const gate = await identityGate(request)
    if (gate.response) return { response: gate.response }
    identity = gate.identity
    global = gate.global
  } else {
    const who = await identityOf(request).catch(() => null)
    if (!who) return { response: portalJson({ error: "unauthorized", message: "Sign in first, or send a Miadi token as Authorization: Bearer <token>." }, 401) }
    identity = who
    global = await globalRights(identity)
  }
  const found = findRegistration(id)
  const hidden = portalJson({ error: "not_found", message: "No screenwalk registration answers to that id." }, 404)
  if (!found) return { response: hidden }
  const r = rightsFor(global, found.episodeFolder)
  const registrant = isRegistrant(identity, found.record)
  const rights: PortalRights = { steward: r.steward, reviewer: r.reviewer, registrant, may: r.steward || r.reviewer || registrant }
  if (!rights.may) return { response: hidden }
  return { identity, found, rights }
}

/** The registrations an identity may read the portal records of, for the views across walks. */
export async function readableRegistrations(identity: Identity): Promise<FoundRegistration[]> {
  const global = await globalRights(identity)
  return listRegistrations().filter((found) => {
    const r = rightsFor(global, found.episodeFolder)
    return r.steward || r.reviewer || isRegistrant(identity, found.record)
  })
}

/** The body of a write, read as JSON; null when it is not an object. */
export async function bodyOf(request: Request): Promise<Record<string, unknown> | null> {
  const body = await request.json().catch(() => null)
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : null
}

/** Who and when for one act, from the token and the body (`agent`, `capacity`, `expected_seq`). */
export function actContext(identity: Identity, body: Record<string, unknown>, at = new Date()): ActContext {
  const expected = body.expected_seq
  return {
    at: at.toISOString(),
    by: portalActor(identity, body.agent),
    capacity: capacityOf(body.capacity),
    ...(expected !== undefined && expected !== null && expected !== "" ? { expected_seq: Number(expected) } : {}),
  }
}

/** Land the files an act wrote: committed and pushed by default (`MIADI_SCREENWALK_LANDING`). Never throws. */
export function landPortal(files: string[], subject: string, issue: number): Promise<Landing> {
  return landRegistration(files, subject, `Iggy's Portal over the screenwalk registry: an act on a walk's portal records, appended to its event log (jgwill/Miadi#${issue}).`)
}

/**
 * The confirmed stale interval for follow-ups, in days, from `MIADI_FOLLOWUP_STALE_DAYS`; null while it is held
 * (jgwill/Miadi#1241: 14 days proposed, Guillaume's to confirm, his answer recorded in Episode 592's circle).
 */
export function staleDays(): number | null {
  const n = Number(process.env.MIADI_FOLLOWUP_STALE_DAYS)
  return Number.isFinite(n) && n > 0 ? n : null
}

/** A refusal in the portal's words: a bad input 400, an act the state refuses 409, an unknown id 404. */
export function portalErrorResponse(error: unknown) {
  if (error instanceof PortalError) {
    return portalJson({ error: error.code, message: error.message }, error.code === "conflict" ? 409 : error.code === "not_found" ? 404 : 400)
  }
  return registrationErrorResponse(error)
}
