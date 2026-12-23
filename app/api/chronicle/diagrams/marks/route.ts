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
import { mayWrite, requireApiAccess } from "@/lib/api-access"
import { identityOf } from "@/lib/identity"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { requestReadsExchange } from "@/lib/private-exchange"
import { DRAWING_FILE, episodeDiagramsDir, marksFileOf } from "@/app/chronicle/lib/drawings"

/**
 * /api/chronicle/diagrams/marks — the marks on an episode's drawing (jgwill/smcraft Spec 83),
 * read and written from the episode room.
 *
 * The marks live beside the drawing in its sidecar (`<name>.<kind>.marks.json`), the same
 * file the loom's canvas writes and an agent's `read_marks` / `await_marks` reads. A mark
 * made here wakes a session waiting on the drawing with nothing else to do.
 *
 * GET  `?episode=<folder>&file=<drawing>` → `{ marks, mayWrite, author }`. `author` is who
 *      a mark from this caller will be signed as, or null when the caller must name themself.
 * POST `?episode=<folder>&file=<drawing>` with one change:
 *      `{ action: "add", mark: { elements?, region?, level?, text, kind? }, author? }`
 *      `{ action: "reply", id, text, author? }`
 *      `{ action: "resolve" | "reopen" | "remove", id }`
 *      → `{ marks, change: { action, id } }`
 *
 * Gate: reading follows the episode's audience; writing needs a writer (an admin, or the
 * writer token). The author is the signed-in person, else the person tailscaled names,
 * else the name in the body: `resolveAuthor` from @miadi/annotate-core, the rule every
 * annotator in Miadi applies. Paths are confined to `<root>/<episode>/diagrams/<file>`
 * with a drawing's file name, the same narrow rule the loom applies to chronicle drawings.
 */

export const dynamic = "force-dynamic"

const MAX_TEXT = 4000
const NO_STORE = { "cache-control": "no-store" }

type Target = { ok: true; drawing: string; sidecar: string; file: string } | { ok: false; status: number; error: string }

function target(req: NextRequest): Target {
  const episode = req.nextUrl.searchParams.get("episode") ?? ""
  const file = req.nextUrl.searchParams.get("file") ?? ""
  if (!DRAWING_FILE.test(file)) return { ok: false, status: 400, error: "file is a drawing's name in the episode's diagrams/ folder (.smdf.json, .erdf.json or .sqdf.json)" }
  const dir = episodeDiagramsDir(episode)
  if (!dir) return { ok: false, status: 404, error: `no episode ${episode}` }
  const drawing = path.join(dir, file)
  try {
    const stat = fs.lstatSync(drawing)
    if (!stat.isFile()) return { ok: false, status: 404, error: `${file} is not a drawing` }
  } catch {
    return { ok: false, status: 404, error: `${episode} holds no ${file}` }
  }
  const sidecar = path.join(dir, marksFileOf(file))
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
async function writes(req: NextRequest): Promise<boolean> {
  if (await mayWrite(req)) return true
  const identity = await identityOf(req).catch(() => null)
  return identity?.system === "writer"
}

async function readable(req: NextRequest): Promise<Response | null> {
  const episode = req.nextUrl.searchParams.get("episode") ?? ""
  if (await episodeHiddenFromRequest(req, episode)) return requireApiAccess(req)
  return null
}

export async function GET(req: NextRequest) {
  const t = target(req)
  if (!t.ok) return NextResponse.json({ error: t.error }, { status: t.status, headers: NO_STORE })
  const hidden = await readable(req)
  if (hidden) return hidden
  const writer = await writes(req)
  const author = (await signedPerson(req)) ?? tailnetPerson(req)
  // A mark is a person's words and the seat's answers: a visitor reads none (jgwill/Miadi#1367).
  const marks = (await requestReadsExchange(req)) ? read(t).file.marks : []
  return NextResponse.json({ marks, mayWrite: writer, author }, { headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const t = target(req)
  if (!t.ok) return NextResponse.json({ error: t.error }, { status: t.status })
  if (!(await writes(req))) {
    const denied = await requireApiAccess(req, { write: true })
    if (denied) return denied
  }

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
  return NextResponse.json({ marks: next.marks, change, doc: t.drawing }, { headers: NO_STORE })
}
