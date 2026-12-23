// A door on this host: a throwaway chronicle, a store in a temporary folder, a stand-in for the provider's read
// addresses, and one for the Miadi app's /api/identity/me. Nothing here reads the host's configuration.
import { createServer } from "node:http"
import { createReadStream, existsSync, mkdirSync, mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs"
import { createHash } from "node:crypto"
import { tmpdir } from "node:os"
import path from "node:path"
import { MediaService, bytesSource, hostProviderFromConfig } from "@miadi/media-provider"
import { MediaState, cookieValue, createDoor, miadiIdentify, writerIdentify } from "../dist/index.js"

export const sha = (b) => createHash("sha256").update(b).digest("hex")
export const HTML = { accept: "text/html,application/xhtml+xml" }
export const WRITER = "writer-secret"
const listen = (handler) => new Promise((resolve) => { const s = createServer(handler); s.listen(0, "127.0.0.1", () => resolve(s)) })
export const at = (s) => `http://127.0.0.1:${s.address().port}`

/** The Miadi app, as the door sees it: who a credential is, and the days it does not answer. */
export async function miadiApp() {
  const people = new Map([["mwt_admin-0123456789abcdef", { name: "Guillaume", permissions: ["*"] }], ["mwt_guest-0123456789abcdef", { name: "Guest", permissions: [] }]])
  const app = { people, calls: 0, mode: "ok", server: null }
  app.server = await listen((req, res) => {
    app.calls++
    if (app.mode === "closed") return req.socket.destroy()
    if (app.mode === "silent") return
    if (app.mode === "bad gateway") return res.writeHead(502).end("bad gateway")
    const token = /^Bearer (.+)$/.exec(req.headers.authorization ?? "")?.[1] ?? cookieValue(req.headers.cookie, "miadi_identity")
    const p = people.get(token)
    if (!p) return res.writeHead(401, { "content-type": "application/json" }).end('{"error":"Sign in first"}')
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ person: { name: p.name }, permissions: p.permissions }))
  })
  app.url = at(app.server)
  return app
}
export const ADMIN = "mwt_admin-0123456789abcdef"
export const GUEST = "mwt_guest-0123456789abcdef"

export async function setup({ signer = false, door = {}, app, identify, here = false } = {}) {
  const dir = mkdtempSync(path.join(tmpdir(), "media-door-"))
  const root = path.join(dir, "chronicle")
  mkdirSync(root)
  const bytes = path.join(dir, "bytes")
  const types = new Map()
  // The provider's own read addresses, which a browser reaches without the door.
  const store = { mode: "ok", server: null }
  const fromStore = (req, res) => {
    if (store.mode === "closed") return req.socket.destroy()
    if (store.mode === "silent") return
    const { pathname, searchParams } = new URL(req.url, "http://x")
    const key = pathname.replace(/^\/(?:__store\/)?/, "")
    const file = path.join(bytes, key)
    if (Date.now() > Number(searchParams.get("exp"))) return res.writeHead(403, { "content-type": "application/xml" }).end("<Error><Code>ExpiredRequest</Code></Error>")
    if (!existsSync(file)) return res.writeHead(404, { "content-type": "application/xml" }).end("<Error><Code>NoSuchKey</Code></Error>")
    const size = statSync(file).size
    const m = /bytes=(\d+)-(\d*)/.exec(req.headers.range ?? "")
    const [a, b] = m ? [Number(m[1]), m[2] ? Math.min(Number(m[2]), size - 1) : size - 1] : [0, size - 1]
    res.writeHead(m ? 206 : 200, { "content-type": types.get(key) ?? "application/octet-stream", "accept-ranges": "bytes", "content-length": b - a + 1, ...(m ? { "content-range": `bytes ${a}-${b}/${size}` } : {}) })
    createReadStream(file, { start: a, end: b }).pipe(res)
  }
  store.server = await listen(fromStore)
  const factories = {
    host: hostProviderFromConfig,
    signer: async (cfg, env) => {
      const inner = await hostProviderFromConfig({ ...cfg, kind: "host" }, env)
      return {
        id: cfg.id,
        kind: "signer",
        capabilities: () => ({ ...inner.capabilities(), signedReadMaxSeconds: 3600 }),
        signedRead: async (key, o) => ({ url: `${here ? `${base}/__store` : at(store.server)}/${key}?exp=${Date.now() + o.seconds * 1000}&s=${o.seconds}&d=${o.disposition}`, expiresAt: new Date(Date.now() + o.seconds * 1000).toISOString() }),
        put: (...a) => inner.put(...a), head: (...a) => inner.head(...a), read: (...a) => inner.read(...a), delete: (...a) => inner.delete(...a),
      }
    },
  }
  const config = {
    providers: [{ id: "disk", kind: signer ? "signer" : "host", scope: "factory", settings: { root: bytes } }],
    placement: [{ id: "default", scope: "factory", mode: "hold", providers: ["disk"] }],
  }
  const service = await MediaService.fromConfig(config, factories, {})
  const state = new MediaState(path.join(dir, "state"))
  const who = identify ?? writerIdentify(WRITER, app ? miadiIdentify(app.url, app.ttlMs, app.options) : async (req) => {
    if (req.headers.authorization === "Bearer reader") return { name: "Reader", write: false, via: "bearer" }
    if (cookieValue(req.headers.cookie, "miadi_identity") === "admin-cookie") return { name: "Guillaume", write: true, via: "cookie" }
    return null
  })
  let handler
  // With `here` the storage answers on the same server, because the page takes its film from this host or over https.
  const server = await listen((req, res) => void (req.url.startsWith("/__store/") ? fromStore(req, res) : handler(req, res)))
  const base = at(server)
  // `here`: the door's public address is this very server, so a browser can follow its redirects.
  const addresses = here ? { publicUrl: base, prefixes: ["/media"], signedInUrl: `${base}/media`, appUrl: "https://app.example" } : { publicUrl: "https://media.example" }
  handler = createDoor({ service, state, identify: who, readSeconds: 120, chronicleRoot: root, ...addresses, ...door })
  const put = async (body, mime = "video/mp4", name = "clip.mp4", episode) => {
    const record = await service.put({ source: bytesSource(body, mime, name), stage: "distributed", mimeType: mime, name })
    types.set(record.custodies[0].key, mime)
    const stored = { ...record, at: new Date().toISOString(), by: "test", name, ...(episode ? { episode } : {}) }
    state.addRecord(stored)
    return stored
  }
  /** An episode's folder: its manifest, and film records by folder (an object, or the text of the file). */
  const episode = (folder, { yaml, films = {} } = {}) => {
    mkdirSync(path.join(root, folder), { recursive: true })
    writeFileSync(path.join(root, folder, "episode.yaml"), yaml ?? `episode: ${/episode-(\d+)/.exec(folder)[1]}\n`)
    for (const [name, film] of Object.entries(films)) {
      mkdirSync(path.join(root, folder, "film", name), { recursive: true })
      writeFileSync(path.join(root, folder, "film", name, "film.json"), typeof film === "string" ? film : JSON.stringify(film))
    }
  }
  const get = async (target, headers = {}, init = {}) => {
    const r = await fetch(new URL(target, base), { headers, redirect: "manual", ...init })
    return { status: r.status, headers: r.headers, location: r.headers.get("location"), cookies: r.headers.getSetCookie(), text: await r.text() }
  }
  const close = () => {
    for (const s of [server, store.server, ...(app ? [app.server] : [])]) { s.closeAllConnections(); s.close() }
    rmSync(dir, { recursive: true, force: true })
  }
  return { dir, root, config, service, state, store, base, bytes, put, episode, get, close }
}

export const film = (address, over = {}) => ({ schema: "miadi.film.v1", name: "un-film", title: "Un film", in_force: { version: "v1" }, versions: [{ version: "v1", media: address }], ...over })

/** What a browser keeps and follows, with the app's sign-in cookie sent under /media alone. */
export async function follow(s, target, jar, hops = 6) {
  const trail = []
  let url = new URL(target, s.base)
  for (let i = 0; i < hops; i++) {
    const underApp = url.pathname.startsWith("/media/")
    const cookie = Object.entries(jar).filter(([k]) => (k === "miadi_identity") === underApp).map(([k, v]) => `${k}=${v}`).join("; ")
    const r = await s.get(url, { ...HTML, ...(cookie ? { cookie } : {}) })
    for (const c of r.cookies) {
      const [, k, v] = /^([^=]+)=([^;]*)/.exec(c)
      if (/Max-Age=0/.test(c)) delete jar[k]
      else jar[k] = v
    }
    trail.push(`${r.status} ${url.pathname}`)
    if (r.status !== 302) return { ...r, trail, url }
    // The public host of a door behind https is this same server.
    const next = new URL(r.location, url)
    url = new URL(next.pathname + next.search, s.base)
  }
  return { trail }
}
export const h1 = (html) => /<h1>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? html
