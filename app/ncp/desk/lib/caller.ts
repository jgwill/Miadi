// Who is at the desk, decided once for the page and for every desk route.
//
// Two kinds of desk, by key:
//   person-<id>   a person's desk. Only that person writes it and decides on it.
//   agent-<name>  an agent's or a seat's desk (a demonstration). The shared writer
//                 token writes it.
// An agent reaches a person's desk only through a suggestion, which the person
// decides on. The shared writer is the writer token itself, in an Authorization
// header or in the studio's own cookie (`/api/ncp/session`); a person's own token
// in that cookie is that person, never the shared writer (review F1).
// Ref: jgwill/Miadi#780.
import { NextResponse } from "next/server"
import { tierOfIdentity } from "@/lib/api-access"
import { bearerToken, isReaderToken, isWriterToken } from "@/lib/api-tokens"
import { personFromNode } from "@medicine-wheel/community-identity"
import { identityFromToken, seatHolderNodes, type Identity } from "@/lib/identity"
import { NCP_SESSION_COOKIE } from "@/app/ncp/lib/auth"
import { reachOfIdentity, reachOfRequest } from "@/app/ncp/lib/reach"
import { rank } from "@/app/ncp/lib/reach-rule"
import { DeskError, authorKeyOf, isAuthorKey } from "./desk-store"

export const PERSON_PREFIX = "person-"
export const AGENT_PREFIX = "agent-"

/** A person's desk key: their person id, file-safe. */
export function personDeskKey(personId: string): string | null {
  const key = authorKeyOf(`${PERSON_PREFIX}${personId}`)
  return key && key.startsWith(PERSON_PREFIX) ? key : null
}

/** An agent's desk key, from the name it writes under. */
export function agentDeskKey(name: string): string | null {
  const key = authorKeyOf(`${AGENT_PREFIX}${name}`)
  return key && key.startsWith(AGENT_PREFIX) ? key : null
}

/** The person whose desk this key is, or null. A suggestion may reach a person's desk before they open it. */
export async function personForDeskKey(key: string): Promise<Identity["person"] | null> {
  if (!key.startsWith(PERSON_PREFIX)) return null
  for (const node of await seatHolderNodes()) {
    const person = personFromNode(node)
    if (person && personDeskKey(person.id) === key) return person
  }
  return null
}

export interface DeskCaller {
  /** The desk's author key this request is about. */
  key: string
  /** The caller's own desk key, when the caller is a person. */
  ownKey: string | null
  /** The person calling, if any. */
  person: Identity["person"] | null
  /** The person's identity on the wheel, for acts in their own name (a diary entry in a ceremony). */
  identity: Identity | null
  /** The writer token itself. */
  sharedWriter: boolean
  read: boolean
  write: boolean
  /** May post a suggestion. */
  suggest: boolean
  /** May spend a model or transcription call (the studio's "Ask the story agents"), by sign-in or the studio's own token. */
  agentLive: boolean
  /** May read takes' transcripts, as the room's file reader admits them (`mayWrite`). */
  transcripts: boolean
}

function studioCookieToken(request: Request): string | null {
  const header = request.headers.get("cookie") ?? ""
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=")
    if (name !== NCP_SESSION_COOKIE) continue
    try {
      return decodeURIComponent(rest.join("=")) || null
    } catch {
      return null
    }
  }
  return null
}

export async function deskCaller(request: Request, requestedKey: string | null): Promise<DeskCaller> {
  if (requestedKey !== null && !isAuthorKey(requestedKey)) {
    throw new DeskError(400, "An author key is lowercase letters, digits, dot, dash or underscore.")
  }
  let reach = await reachOfRequest(request)
  const cookie = studioCookieToken(request)
  const sharedWriter = isWriterToken(bearerToken(request)) || isWriterToken(cookie)
  // A person who enabled the studio with their own token rather than signing in at /me.
  if (!reach.person && cookie && !isReaderToken(cookie)) {
    const identity = await identityFromToken(cookie).catch(() => null)
    if (identity && !identity.system) reach = { ...(await reachOfIdentity(identity)), person: identity }
  }
  const identity = reach.person && !reach.person.system ? reach.person : null
  const person = identity?.person ?? null
  const ownKey = person ? personDeskKey(person.id) : null
  const key = requestedKey ?? ownKey
  if (!key) throw new DeskError(400, "Sign in to open your desk, or name the desk's author with ?author=<key>.")

  const personWriter = person !== null && rank(reach.tier) >= rank("writer")
  const apiWriter = identity ? (await tierOfIdentity(identity)) === "write" : false
  return {
    key,
    ownKey,
    person,
    identity,
    sharedWriter,
    read: rank(reach.tier) >= rank("reader") || isReaderToken(cookie),
    write: (personWriter && key === ownKey) || (sharedWriter && key.startsWith(AGENT_PREFIX)),
    suggest: sharedWriter || personWriter || reach.agentLive,
    agentLive: reach.agentLive,
    transcripts: sharedWriter || apiWriter,
  }
}

/** `{ error, message }`, as `app/api/AGENTS.md` asks. */
export function deskErrorResponse(error: unknown): Response {
  const headers = { "cache-control": "no-store" }
  if (error instanceof DeskError) {
    return NextResponse.json({ error: error.code, message: error.message, ...error.detail }, { status: error.status, headers })
  }
  if (error && typeof error === "object" && (error as { name?: string }).name === "DeskError") {
    // A move the desk package refused (@miadi/authors-desk DeskError).
    return NextResponse.json({ error: (error as { code?: string }).code ?? "refused", message: (error as Error).message }, { status: 422, headers })
  }
  console.error("[ncp/desk]", error)
  return NextResponse.json({ error: "desk_failed", message: error instanceof Error ? error.message : String(error) }, { status: 500, headers })
}

export const noStore = (body: unknown, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store" } })
