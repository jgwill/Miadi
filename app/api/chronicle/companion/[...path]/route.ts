import { statSync } from "node:fs"
import path from "node:path"
import { NextRequest } from "next/server"
import { resolveEpisodeDir } from "@miadi/episode-vessel"
import { companionRepliesDir, readCompanionReplies } from "@miadi/companion-ui/node"
import { mayWrite, requireApiAccess } from "@/lib/api-access"
import { canReadCeremony } from "@/lib/ceremony-access"
import { exchangeOf } from "@/lib/ceremony-exchange"
import { identityOf } from "@/lib/identity"
import { episodeHiddenFromRequest } from "@/lib/chronicle-audience"
import { requestReadsExchange } from "@/lib/private-exchange"
import { wheel } from "@/lib/wheel"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"

/**
 * /api/chronicle/companion/* — the Mia episode companion's phone-capture service, as the
 * episode room reaches it (jgwill/smcraft Spec 84, jgwill/Miadi#593).
 *
 * The room's Talk dock (`CompanionDock` from `@miadi/stateloom-canvas`) records takes and
 * reads the conversation of the episode's companion. The service listens on its own host
 * and port (`MIADI_PHONE_CAPTURE_URL`, default `http://127.0.0.1:8771`); the browser asks
 * this server, which passes the request on. The allowlists are the loom's own
 * (jgwill/smcraft `web/src/app/api/companion/[...path]/route.ts`):
 *
 *   READ   health, episodes, thread, recorder, replies, a reply's voice, a step's voice
 *   WRITE  takes, takes/part, takes/diagnostic, recorder, a reply's feedback, a reply's voice
 *
 * A reply is never posted through here: the service takes replies from its own host only,
 * and every request this route forwards carries `x-forwarded-for`, which is how the service
 * tells a forwarded request from its seat's.
 *
 * Gate, the room's rules:
 * - every request names its episode (`?episode=<folder>`), an episode of this chronicle the
 *   caller may read; a JSON body that names an episode must name the same one, and a reply
 *   named by id must be one the companion keeps for that episode;
 * - `ceremony=<id>` on the thread, a take or its parts names a ceremony of that episode, whose
 *   conversation is read and written instead of the episode's whole one (jgwill/Miadi#1197);
 * - `ceremony=<id>` on a reply names the ceremony it was said in: a reply of a conversation held there is
 *   heard by whoever reads that ceremony, and by nobody else (rispecs/ceremony-drawings);
 * - a reply's voice is heard by people signed in, in a public episode too (jgwill/Miadi#1367);
 * - everything else needs a writer, as marks do (`app/api/chronicle/diagrams/marks`): the
 *   writes, and the thread, since it carries the person's takes (lib/episodeCompanion.ts
 *   keeps takes for a writer only).
 *
 * Bodies and audio stream both ways (a take is minutes of audio; a voice is played by
 * byte range).
 */

export const dynamic = "force-dynamic"
export const revalidate = 0

const ID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}"
const EPISODE_NAME = /^\d{4}-\d{2}-\d{2}-episode-\d+-[a-z0-9-]+$/
const DEFAULT_URL = "http://127.0.0.1:8771"
const MAX_JSON = 256 * 1024

/** Heard by people signed in: a reply's voice, a step's voice. */
const HEARD = [new RegExp(`^replies/(${ID})/audio$`), new RegExp(`^replies/(${ID})/steps/\\d{1,2}/audio$`)]
/** Read by a writer only. */
const READ = [/^health$/, /^episodes$/, /^thread$/, /^recorder$/, /^replies$/]
const WRITE = [/^takes$/, /^takes\/part$/, /^takes\/diagnostic$/, /^recorder$/, new RegExp(`^replies/(${ID})/voice$`), new RegExp(`^replies/(${ID})/feedback$`)]
/** POSTs whose JSON body names the episode. */
const JSON_BODY = new Set(["recorder", "takes/diagnostic"])
/** Routes that need no episode: they are not about one. */
const ANY_EPISODE = new Set(["health", "episodes"])

/** The request headers the service reads. */
const PASS_IN = ["content-type", "range", "accept"]
/** The response headers the page needs, for JSON and for ranged audio. */
const PASS_OUT = ["content-type", "content-range", "accept-ranges", "content-length", "cache-control"]

function refuse(status: number, error: string): Response {
  return Response.json({ success: false, error }, { status, headers: { "cache-control": "no-store" } })
}

/** May this caller write: the writer tier, an admin, or the writer token in the identity cookie. Same rule as the marks route. */
async function writes(req: NextRequest): Promise<boolean> {
  if (await mayWrite(req)) return true
  const identity = await identityOf(req).catch(() => null)
  return identity?.system === "writer"
}

/** The episode folder the request names, when it is one of this chronicle's. */
function roomEpisode(asked: string): string | null {
  if (!EPISODE_NAME.test(asked)) return null
  try {
    const folder = path.basename(resolveEpisodeDir(asked, { root: chronicleRoot() }).dir)
    return folder === asked ? folder : null
  } catch {
    return null
  }
}

/** The ceremony the request names is one the episode's folder holds. */
function inEpisode(ceremony: string, episode: string): boolean {
  if (!new RegExp(`^${ID}$`).test(ceremony)) return false
  try {
    return statSync(path.join(resolveEpisodeDir(episode, { root: chronicleRoot() }).dir, "ceremonies", ceremony)).isDirectory()
  } catch {
    return false
  }
}

function matchOf(list: RegExp[], p: string): RegExpExecArray | null {
  for (const re of list) {
    const m = re.exec(p)
    if (m) return m
  }
  return null
}

/** A reply the companion keeps for this episode: its files on this host, else its thread. */
async function replyInEpisode(base: string, episode: string, id: string, client: string): Promise<boolean> {
  if (readCompanionReplies(companionRepliesDir(), episode).some((r) => r.id === id)) return true
  try {
    const r = await fetch(new URL(`api/thread?episode=${encodeURIComponent(episode)}`, base), {
      headers: { "x-forwarded-for": client },
      cache: "no-store",
    })
    const body = (await r.json()) as { items?: { kind?: string; id?: string }[] }
    return !!body.items?.some((item) => item.kind === "reply" && item.id === id)
  } catch {
    return false
  }
}

/** A reply said in a conversation of this ceremony, asked for by someone who reads it: its exchange names it. */
async function replyInCeremony(req: NextRequest, episode: string, id: string, replyId: string): Promise<boolean> {
  try {
    const [identity, ceremony] = await Promise.all([identityOf(req), wheel().ceremonies.get(id)])
    if (!identity || !ceremony || !(await canReadCeremony(identity, ceremony, { agentView: true }))) return false
    const held = exchangeOf(ceremony)
    return held?.episode === episode && held.exchange.replies.some((r) => r.id === replyId)
  } catch {
    return false
  }
}

async function forward(req: NextRequest, ctx: { params: Promise<{ path?: string[] }> }): Promise<Response> {
  const raw = process.env.MIADI_PHONE_CAPTURE_URL?.trim() || DEFAULT_URL
  const base = raw.endsWith("/") ? raw : `${raw}/`
  const { path: parts = [] } = await ctx.params
  if (parts.some((p) => p === ".." || p === "." || p.includes("/"))) return refuse(400, "bad path")
  const route = parts.join("/")
  const method = req.method === "HEAD" ? "GET" : req.method

  if (method === "POST" && route === "replies") return refuse(403, "replies are posted from the companion's own host, not through the room")
  const heard = method === "GET" ? matchOf(HEARD, route) : null
  const read = method === "GET" ? matchOf(READ, route) : null
  const written = method === "POST" ? matchOf(WRITE, route) : null
  if (!heard && !read && !written) return refuse(404, `not passed to the companion: ${req.method} ${route}`)

  // The episode: named, one of this chronicle's, readable by the caller.
  const asked = req.nextUrl.searchParams.get("episode") ?? ""
  const episode = asked ? roomEpisode(asked) : null
  if (!episode && !(read && ANY_EPISODE.has(route))) return refuse(asked ? 404 : 400, asked ? `no episode ${asked} in this chronicle` : "name the room's episode: ?episode=<folder>")
  if (episode && (await episodeHiddenFromRequest(req, episode))) {
    const denied = await requireApiAccess(req)
    if (denied) return denied
  }
  if (heard && !(await requestReadsExchange(req))) return refuse(401, "what a companion and a person say to each other is heard by people signed in")
  if (!heard && !(await writes(req))) {
    const denied = await requireApiAccess(req, { write: true })
    if (denied) return denied
  }

  const ceremony = req.nextUrl.searchParams.get("ceremony")
  if (ceremony !== null && !(episode && inEpisode(ceremony, episode))) return refuse(404, "no such ceremony in this episode")

  // Never empty: an empty or absent header is what the service reads as its own host.
  const client = req.headers.get("x-forwarded-for") || req.headers.get("x-real-ip") || "miadi-episode-room"

  // A reply named by id belongs to the room's episode.
  const replyId = (heard ?? written)?.[1]
  if (replyId && episode && !(await replyInEpisode(base, episode, replyId, client)) && !(ceremony && (await replyInCeremony(req, episode, ceremony, replyId)))) {
    return refuse(404, "no such reply in this episode")
  }

  // A JSON body that names an episode names the room's.
  let body: BodyInit | null | undefined
  if (method === "POST" && JSON_BODY.has(route)) {
    const text = await req.text()
    if (text.length > MAX_JSON) return refuse(413, "request body too large")
    let named: unknown
    try {
      named = (JSON.parse(text) as { episode?: unknown }).episode
    } catch {
      return refuse(400, "the body is JSON")
    }
    if (named !== episode) return refuse(403, "the body names another episode than the room's")
    body = text
  } else if (method === "POST") {
    body = req.body
  }

  const target = new URL(`api/${parts.map(encodeURIComponent).join("/")}`, base)
  target.search = req.nextUrl.search

  const headers = new Headers()
  for (const name of PASS_IN) {
    const value = req.headers.get(name)
    if (value) headers.set(name, value)
  }
  headers.set("x-forwarded-for", client)
  const login = req.headers.get("tailscale-user-login")
  if (login) headers.set("tailscale-user-login", login)

  let upstream: Response
  try {
    upstream = await fetch(target, {
      method: req.method,
      headers,
      body,
      // A streamed request body (a take as it is sent) needs half duplex in Node's fetch.
      ...(body && typeof body !== "string" ? { duplex: "half" } : {}),
      cache: "no-store",
      redirect: "manual",
      signal: req.signal,
    } as RequestInit)
  } catch (e) {
    return refuse(502, `the companion did not answer at ${target.origin}: ${e instanceof Error ? e.message : String(e)}`)
  }

  const out = new Headers({ "cache-control": "no-store" })
  for (const name of PASS_OUT) {
    const value = upstream.headers.get(name)
    if (value) out.set(name, value)
  }
  return new Response(req.method === "HEAD" ? null : upstream.body, { status: upstream.status, headers: out })
}

export const GET = forward
export const HEAD = forward
export const POST = forward
