/**
 * The marks on a drawing (jgwill/smcraft Spec 83), read and changed in the sidecar beside it.
 *
 * Two routes answer with this: an episode's drawings (`app/api/chronicle/diagrams/marks`) and a
 * ceremony's (`app/api/ceremony/[id]/drawings/marks`). Each keeps its own gate and names the folder;
 * what a mark is, who signs it and how it is written are the same.
 *
 * The author is the signed-in person, else the person tailscaled names, else the name in the body:
 * `resolveAuthor` from @miadi/annotate-core, the rule every annotator in Miadi applies.
 * Server-only.
 */

import fs from "node:fs"
import path from "node:path"
import { NextRequest, NextResponse } from "next/server"
import { resolveAuthor } from "@miadi/annotate-core"
import {
  addMark,
  readMarksFile,
  removeMark,
  reopenMark,
  replyToMark,
  resolveMark,
  type MarkAuthor,
  type MarkInput,
  type MarksChange,
  type MarksFile,
} from "@miadi/stateloom-protocol"
import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { mayWrite } from "@/lib/api-access"
import { landDoorFiles } from "@/lib/chronicle-landing"
import { identityOf } from "@/lib/identity"
import { readFrom } from "@/lib/private-exchange"
import { marksFileOf } from "@/app/chronicle/lib/drawings"

const MAX_TEXT = 4000
const NO_STORE = { "cache-control": "no-store" }

export type MarksTarget = { ok: true; drawing: string; sidecar: string; file: string } | { ok: false; status: number; error: string }
type Found = Extract<MarksTarget, { ok: true }>

/** The drawing `file` in `dir` and its sidecar. `file` is a drawing's bare name, checked by the caller; `holder` is who holds it, for the refusal. */
export function marksTarget(dir: string, file: string, holder: string): MarksTarget {
  const drawing = path.join(/*turbopackIgnore: true*/ dir, file)
  try {
    const stat = fs.lstatSync(drawing)
    if (!stat.isFile()) return { ok: false, status: 404, error: `${file} is not a drawing` }
  } catch {
    return { ok: false, status: 404, error: `${holder} holds no ${file}` }
  }
  const sidecar = path.join(/*turbopackIgnore: true*/ dir, marksFileOf(file))
  try {
    if (fs.lstatSync(sidecar).isSymbolicLink()) return { ok: false, status: 403, error: `${marksFileOf(file)} is a link; marks are written to a file beside the drawing only` }
  } catch {
    // No sidecar yet: the first mark makes it.
  }
  return { ok: true, drawing, sidecar, file }
}

function read(t: { sidecar: string; file: string }): { file: MarksFile; unreadable: boolean } {
  let raw: string
  try {
    raw = fs.readFileSync(t.sidecar, "utf-8")
  } catch {
    return { file: { doc: t.file, marks: [] }, unreadable: false }
  }
  try {
    return { file: readMarksFile(JSON.parse(raw), t.file), unreadable: false }
  } catch {
    return { file: { doc: t.file, marks: [] }, unreadable: true }
  }
}

/** Durable before it is told: a temporary file beside the sidecar, then a rename. */
function write(sidecar: string, next: MarksFile): void {
  const temp = `${sidecar}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(temp, JSON.stringify(next, null, 2) + "\n", { mode: 0o664 })
  fs.renameSync(temp, sidecar)
}

/** The person tailscaled named, when the request is a trusted tailnet request. */
function tailnetPerson(req: NextRequest): { id: string; name: string } | null {
  if (!isTrustedTailnetRequest(req)) return null
  const login = req.headers.get("tailscale-user-login")?.trim().toLowerCase()
  if (!login) return null
  const name = req.headers.get("tailscale-user-name")?.trim()
  return { id: login, name: name || login }
}

async function signedPerson(req: NextRequest): Promise<{ id: string; name: string } | null> {
  const identity = await identityOf(req).catch(() => null)
  return identity && !identity.system ? { id: identity.person.id, name: identity.person.name } : null
}

function typedAuthor(v: unknown): { id: string; name: string } | undefined {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>
  const name = typeof o.name === "string" ? o.name.trim().slice(0, 80) : ""
  if (!name) return undefined
  return { id: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "someone", name }
}

/**
 * May this caller write marks: the writer tier by header or query (`mayWrite`), an admin by
 * their token, or the writer token kept in the identity cookie, as signing in at /me does.
 */
export async function requestWritesMarks(req: NextRequest): Promise<boolean> {
  if (await mayWrite(req)) return true
  const identity = await identityOf(req).catch(() => null)
  return identity?.system === "writer"
}

/** `{ marks, mayWrite, author }`. `author` is who a mark from this caller is signed as, null when they must name themself. */
export async function answerMarks(req: NextRequest, t: Found, { from, mayWrite: writer }: { from: string | null; mayWrite: boolean }): Promise<NextResponse> {
  const author = (await signedPerson(req)) ?? tailnetPerson(req)
  return NextResponse.json({ marks: read(t).file.marks.filter((mark) => readFrom(from, mark.at)), mayWrite: writer, author }, { headers: NO_STORE })
}

/** Makes the one change the body names, for a caller the route already let write. */
export async function changeMarks(req: NextRequest, t: Found): Promise<NextResponse> {
  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ error: "Body must be JSON: { action, ... }" }, { status: 400 })
  }

  const current = read(t)
  if (current.unreadable) {
    return NextResponse.json({ error: `${marksFileOf(t.file)} is not readable JSON; fix or move it before marking again` }, { status: 409 })
  }

  const needsAuthor = body.action === "add" || body.action === "reply"
  let author: MarkAuthor | null = null
  if (needsAuthor) {
    const decision = resolveAuthor({ signed: await signedPerson(req), asserted: tailnetPerson(req), typed: typedAuthor(body.author) })
    if (decision.refused) return NextResponse.json({ error: decision.refused }, { status: 409 })
    if (!decision.author) return NextResponse.json({ error: "say who you are: a mark carries its author's name" }, { status: 400 })
    // The room speaks for a person. An agent writes through the loom's MCP or smcx.
    author = { id: decision.author.id, name: decision.author.name, role: "person" }
  }

  const at = new Date().toISOString()
  const id = typeof body.id === "string" ? body.id : ""
  const text = (v: unknown) => (typeof v === "string" ? v.slice(0, MAX_TEXT) : "")
  let next: MarksFile
  let change: { action: MarksChange; id: string }
  try {
    switch (body.action) {
      case "add": {
        const m = (body.mark && typeof body.mark === "object" ? body.mark : {}) as Partial<MarkInput>
        next = addMark(
          current.file,
          {
            text: text(m.text),
            kind: m.kind,
            elements: Array.isArray(m.elements) ? m.elements.filter((e): e is string => typeof e === "string").slice(0, 50) : undefined,
            region: m.region,
            level: typeof m.level === "string" ? m.level : undefined,
            author: author!,
          },
          at,
        )
        change = { action: "add", id: next.marks[next.marks.length - 1].id }
        break
      }
      case "reply":
        next = replyToMark(current.file, id, { author: author!, text: text(body.text) }, at)
        change = { action: "reply", id }
        break
      case "resolve":
        next = resolveMark(current.file, id)
        change = { action: "resolve", id }
        break
      case "reopen":
        next = reopenMark(current.file, id)
        change = { action: "reopen", id }
        break
      case "remove":
        next = removeMark(current.file, id)
        change = { action: "remove", id }
        break
      default:
        return NextResponse.json({ error: "action is one of add, reply, resolve, reopen, remove" }, { status: 400 })
    }
  } catch (e) {
    return NextResponse.json({ error: e instanceof Error ? e.message : String(e) }, { status: 400 })
  }

  try {
    write(t.sidecar, next)
  } catch (e) {
    return NextResponse.json({ error: `the marks were not written: ${e instanceof Error ? e.message : String(e)}` }, { status: 500 })
  }
  const landing = await landDoorFiles({
    door: `POST ${req.nextUrl.pathname}`,
    files: [t.sidecar],
    what: `mark ${change.id} on ${t.file}: ${change.action}`,
    by: author?.name ?? (await signedPerson(req))?.name,
  })
  return NextResponse.json({ marks: next.marks, change, doc: t.drawing, ...(landing ? { landing } : {}) }, { headers: NO_STORE })
}
