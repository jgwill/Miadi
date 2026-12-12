import { readFileSync } from "node:fs"
import { homedir } from "node:os"
import { join } from "node:path"
import { NextResponse } from "next/server"
import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { isWriterRequest, mayWrite, personAccess, requireApiAccess } from "@/lib/api-access"
import { ceremonyReader } from "@/lib/ceremony-access"
import type { Identity } from "@/lib/identity"
import { DRAFTS_AUTHOR_ENV, DRAFTS_READ_PERMISSION, DRAFTS_RUN_PERMISSION, DRAFTS_WRITE_PERMISSION, draftAuthorOf, draftWordsReaderOf, reachOf, seatedTarget, type DraftReach, type DraftWordsReader } from "@/lib/tide-drafts"
import { may } from "@/lib/identity"
import { wheel } from "@/lib/wheel"
import { sessionGate } from "@/lib/session-gate"
import { viewerServed } from "@/lib/session-reach"
import { circlesOf } from "@medicine-wheel/community-identity"

/**
 * Who reads /api/tide/drafts and who may withdraw a draft or flag it ready
 * (jgwill/Miadi#691, Episode 548 H3 and R1).
 *
 * Reach (`reachOf` in lib/tide-drafts.ts): a named person reads drafts by permission,
 * not by being their author (Guillaume, 2026-10-31). With "Decide on drafts being
 * prepared" (tide_drafts_write) and a role that writes, they read W1's detail; with
 * "Read drafts being prepared" (tide_drafts_read) they read as an observer (W3);
 * without either they read nothing (403). Admins hold both through their role, and
 * /admin gives them to anyone else. As with what episodes hold
 * (lib/chronicle-holdings.ts), the permission admits a person whose role does not
 * write, and a role that writes decides as before. A request naming nobody keeps
 * the API gate's answer: the writer tier reads as the author, any other admitted
 * reader as an observer. A withdrawal and a ready flag are a person's decision (the
 * flag is their consent to send), so they need a named person who may decide: a
 * person token, or the /me cookie on a non-GET request, whose role writes or who
 * holds tide_drafts_write, or a tailnet person on a request the write gate
 * admitted. A writer token alone names nobody, and withdraws or flags nothing.
 */

export interface DraftPerson {
  id: string
  name: string
  via: "person" | "tailnet"
}

export async function draftReach(req: Request): Promise<DraftReach | "none"> {
  const access = await personAccess(req, "POST").catch(() => null)
  if (access) {
    // The drafts are those of the factory's sessions: what the person holds on them comes first
    // (lib/session-gate.ts, jgwill/Miadi#1165). Nothing reads nothing. A witness reads the drafts
    // without their words, whatever else they hold. Full trust reads and decides by the relation alone.
    const seat = await sessionGate(req, {}, "read")
    if (!seat.ok) return "none"
    if (seat.capability === "session_witness") return reachOf({ person: { writes: false, readsDrafts: true, decidesDrafts: false } }) ?? "none"
    if (seat.granted) return reachOf({ person: { writes: true, readsDrafts: true, decidesDrafts: true } }) ?? "none"
    const [readsDrafts, decidesDrafts, runsDrafts] = await Promise.all([
      may(access.identity, DRAFTS_READ_PERMISSION),
      may(access.identity, DRAFTS_WRITE_PERMISSION),
      may(access.identity, DRAFTS_RUN_PERMISSION),
    ])
    return reachOf({ person: { writes: access.tier === "write", readsDrafts: readsDrafts || runsDrafts, decidesDrafts } }) ?? "none"
  }
  return reachOf({ writerWithoutPerson: await mayWrite(req) }) ?? "none"
}

export type WithdrawerAnswer =
  | { person: DraftPerson }
  | { refused: "no permission"; name: string }
  | { refused: "no person" }

/** The named person behind a withdrawal, judged as for the POST. */
export async function withdrawerOf(req: Request): Promise<WithdrawerAnswer> {
  const access = await personAccess(req, "POST").catch(() => null)
  if (access) {
    if (access.tier === "write" || (await may(access.identity, DRAFTS_WRITE_PERMISSION))) {
      return { person: { id: access.identity.person.id, name: access.identity.person.name, via: "person" } }
    }
    return { refused: "no permission", name: access.identity.person.name }
  }
  if (isTrustedTailnetRequest(req)) {
    const login = req.headers.get("tailscale-user-login")?.trim().toLowerCase()
    if (login) return { person: { id: login, name: req.headers.get("tailscale-user-name")?.trim() || login, via: "tailnet" } }
  }
  return { refused: "no person" }
}

/**
 * The gate of every draft act (withdraw, ready, unready): a named person who may
 * decide on drafts, by a role that writes or by tide_drafts_write; a tailnet person
 * on a request the write gate admits. Answers the person, or the response to return.
 */
export async function requireDraftPerson(req: Request, act: string): Promise<{ person: DraftPerson } | { response: Response }> {
  // A decision on a draft writes to the factory's sessions (lib/session-gate.ts): a witness is
  // refused, and full trust decides by the relation alone.
  const seat = await sessionGate(req, {}, "write")
  if (!seat.ok) return { response: seat.response }
  if (seat.granted && seat.viewer) return { person: { id: seat.viewer.id, name: seat.viewer.name, via: "person" } }
  const who = await withdrawerOf(req)
  if ("person" in who) {
    if (who.person.via === "tailnet") {
      const denied = await requireApiAccess(req, { write: true })
      if (denied) return { response: denied }
    }
    return who
  }
  if (who.refused === "no permission") {
    return {
      response: NextResponse.json(
        { error: `${who.name} may not decide on drafts being prepared; ${act} needs "Decide on drafts being prepared" (${DRAFTS_WRITE_PERMISSION}), which an admin gives in /admin → People → Additional permissions`, needs: [DRAFTS_WRITE_PERMISSION] },
        { status: 403, headers: { "cache-control": "no-store" } },
      ),
    }
  }
  const denied = await requireApiAccess(req, { write: true })
  if (denied) return { response: denied }
  return {
    response: NextResponse.json(
      { error: "Unauthorized", message: `${act[0].toUpperCase()}${act.slice(1)} needs a signed-in person: sign in at /me` },
      { status: 401, headers: { "WWW-Authenticate": "Bearer", "cache-control": "no-store" } },
    ),
  }
}

/**
 * The gate of running a draft now: a named person or agent who holds
 * tide_drafts_run (admins through their role). Neither a role that writes nor a
 * writer token alone runs a draft: running starts a session. Answers who runs it,
 * or the response to return.
 */
export async function requireDraftRunner(req: Request): Promise<{ person: DraftPerson } | { response: Response }> {
  const seat = await sessionGate(req, {}, "write")
  if (!seat.ok) return { response: seat.response }
  if (seat.granted && seat.viewer) return { person: { id: seat.viewer.id, name: seat.viewer.name, via: "person" } }
  const access = await personAccess(req, "POST").catch(() => null)
  const headers = { "cache-control": "no-store" }
  if (!access) {
    return {
      response: NextResponse.json(
        { error: "Unauthorized", message: "Running a draft needs a signed-in person: sign in at /me" },
        { status: 401, headers: { ...headers, "WWW-Authenticate": "Bearer" } },
      ),
    }
  }
  const { person } = access.identity
  if (!(await may(access.identity, DRAFTS_RUN_PERMISSION))) {
    return {
      response: NextResponse.json(
        { error: `${person.name} may not run drafts; running a draft needs "Run drafts being prepared" (${DRAFTS_RUN_PERMISSION}), which an admin gives in /admin → People → Additional permissions`, needs: [DRAFTS_RUN_PERMISSION] },
        { status: 403, headers },
      ),
    }
  }
  return { person: { id: person.id, name: person.name, via: "person" } }
}

/** Whether this request's person may run drafts: what the Drafts card shows Run now for. */
export async function mayRunDrafts(req: Request): Promise<boolean> {
  const seat = await sessionGate(req, {}, "write")
  if (!seat.ok) return false
  if (seat.granted) return true
  const access = await personAccess(req, "POST").catch(() => null)
  return access ? may(access.identity, DRAFTS_RUN_PERMISSION) : false
}

/**
 * The person who authors the drafts this server reads: `MIADI_DRAFTS_AUTHOR`, else
 * the account's own person from `~/.miadi/person.env` (#887). Read on each call, so
 * a change needs no rebuild. Only the person id is taken from that file.
 */
export function draftAuthor(): string | null {
  let personEnv: string | null = null
  if (!process.env[DRAFTS_AUTHOR_ENV]?.trim()) {
    try {
      personEnv = readFileSync(join(process.env.HOME || homedir(), ".miadi", "person.env"), "utf8")
    } catch {
      personEnv = null
    }
  }
  return draftAuthorOf({ setting: process.env[DRAFTS_AUTHOR_ENV], personEnv })
}

/**
 * Who on this request reads the drafts' words: their author (a person token or the /me cookie
 * naming exactly that person), or an agent the author lets reach their sessions in full
 * (`draftWordsReaderOf`, H2 of jgwill/Miadi#1203). A writer token, the tailnet and loopback name
 * nobody, so they never read a draft's words.
 */
export async function draftWordsReader(req: Request): Promise<DraftWordsReader | null> {
  const author = draftAuthor()
  if (!author) return null
  const access = await personAccess(req).catch(() => null)
  const personId = access?.identity.person.id
  if (!personId) return null
  const served = personId === author ? null : await viewerServed(personId)
  return draftWordsReaderOf({ author, personId, served })
}

export async function readsDraftWords(req: Request): Promise<boolean> {
  return (await draftWordsReader(req)) !== null
}

/** The observer's person, when the request carries one. */
export async function observerOf(req: Request): Promise<Identity | null> {
  return (await personAccess(req).catch(() => null))?.identity ?? null
}

/**
 * The ceremony and circle addresses this person is seated in, out of `addresses`.
 * A wheel that cannot be asked opens nothing: the label stays hidden.
 */
export async function openableFor(identity: Identity | null, addresses: readonly string[]): Promise<Set<string>> {
  const open = new Set<string>()
  if (!identity || addresses.length === 0) return open
  const canRead = ceremonyReader(identity)
  await Promise.all(
    addresses.map(async (address) => {
      const target = seatedTarget(address)
      if (!target) return
      try {
        if (target.kind === "circle") {
          if (await canRead({ participants: [], circle_id: target.id })) open.add(address)
          return
        }
        const ceremony = await wheel().ceremonies.get(target.id)
        if (ceremony && (await canRead(ceremony))) open.add(address)
      } catch (err) {
        console.error("[tide/drafts] could not check a seat for", address, err instanceof Error ? err.message : err)
      }
    }),
  )
  return open
}

// ── A draft shown to one reader, and what they ask (jgwill/Miadi#1023) ────────

/**
 * The named person behind a request, whatever their role reads: a draft shown to a
 * person is theirs to open by that record, not by an API tier.
 */
export async function readerOf(req: Request): Promise<Identity | null> {
  return (await personAccess(req, "POST").catch(() => null))?.identity ?? null
}

/** Only the signed-in identity's current seats count. Wheel failure closes the circle path. */
export async function draftReaderCircles(person: string): Promise<ReadonlySet<string>> {
  try {
    const { items } = await wheel().edges.list({ from: person, limit: "all" })
    return new Set(circlesOf(person, items).map((membership) => membership.circle_id))
  } catch {
    return new Set()
  }
}

/**
 * Who a request about a draft's readers comes from: the drafts' author (a named
 * person, `readsDraftWords` without the agent), software holding the writer token and naming no person
 * (a seat of the factory: it reads the gate and writes an answer), or neither.
 */
export async function readersCaller(req: Request): Promise<{ author: boolean; software: boolean; person: Identity | null }> {
  const person = await readerOf(req)
  if (person) return { author: person.person.id === draftAuthor(), software: false, person }
  return { author: false, software: await isWriterRequest(req), person: null }
}

/** Who a record says did something: the named person, else the writer token. */
export function readersActor(person: Identity | null): { kind: "person"; id: string; name: string } | { kind: "writer token" } {
  return person ? { kind: "person", id: person.person.id, name: person.person.name } : { kind: "writer token" }
}

/** A POST, or DELETE, from another site is refused: the cookie would carry the person's name into it. */
export function fromAnotherSite(req: Request): boolean {
  const site = req.headers.get("sec-fetch-site")
  return site === "cross-site" || site === "same-site"
}
