/**
 * What a browser sees at media.sanctuaireagentique.com: a page for one piece, whose player reads the bytes from the
 * door (which sends that request to the provider), the page that asks a person to sign in, and the short address an
 * episode gives a piece (/<episode number>/<name>), read from the `media:` entries of its episode.yaml.
 */

import { createHash } from "node:crypto"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import path from "node:path"
import { JSON_SCHEMA, load } from "js-yaml"

export const PIECE_NAME = /^[a-z0-9][a-z0-9-]{0,79}$/
const ADDRESS = /^miadi-media:(?:\/\/)?([0-9a-f]{64})$/

export interface NamedPiece {
  /** The episode's directory in the chronicle. */
  episode: string
  name: string
  digest: string
  title?: string
  /** The film's version, when the name is a film's. */
  version?: string
}

export const VERSION = /^v\d{1,3}$/

interface FilmRecord {
  schema?: string
  name?: string
  short?: string
  title?: string
  in_force?: { version?: string }
  versions?: { version?: string; media?: string }[]
}

/** The film records of an episode: film/<folder>/film.json, schema miadi.film.v1. */
export function filmRecords(episodeDir: string): FilmRecord[] {
  const films = path.join(episodeDir, "film")
  if (!existsSync(films)) return []
  return readdirSync(films).flatMap((folder) => {
    const file = path.join(films, folder, "film.json")
    if (!existsSync(file)) return []
    try {
      const record = JSON.parse(readFileSync(file, "utf8")) as FilmRecord
      return record && record.schema === "miadi.film.v1" ? [record] : []
    } catch {
      return []
    }
  })
}

/**
 * The piece an episode names `name` under `media:`. When several entries carry the name, the last one written is
 * the one its page shows: a new version is a new entry, or the old entry's address replaced.
 */
export function resolveNamedPiece(root: string, episodeNumber: number, name: string, version?: string): NamedPiece | null {
  if (!PIECE_NAME.test(name) || (version !== undefined && !VERSION.test(version)) || !existsSync(root)) return null
  const pattern = new RegExp(`^\\d{4}-\\d{2}-\\d{2}-episode-0*${episodeNumber}-`)
  const dirs = readdirSync(root).filter((d) => pattern.test(d))
  if (dirs.length !== 1) return null
  // A film's name or its short name: the version in force, or the one named, when it is stored (versions[].media).
  const film = filmRecords(path.join(root, dirs[0])).find((f) => f.name === name || f.short === name)
  if (film) {
    const wanted = version ?? film.in_force?.version
    const v = (film.versions ?? []).find((x) => x.version === wanted)
    const m = typeof v?.media === "string" ? ADDRESS.exec(v.media.trim()) : null
    if (!v || !m) return null
    return { episode: dirs[0], name: film.name ?? name, digest: m[1], version: v.version, title: `${film.title ?? film.name ?? name}, ${v.version}` }
  }
  if (version !== undefined) return null
  const file = path.join(root, dirs[0], "episode.yaml")
  if (!existsSync(file)) return null
  let media: unknown
  try {
    media = (load(readFileSync(file, "utf8"), { schema: JSON_SCHEMA }) as { media?: unknown } | null)?.media
  } catch {
    return null
  }
  if (!Array.isArray(media)) return null
  let found: NamedPiece | null = null
  for (const entry of media) {
    if (!entry || typeof entry !== "object") continue
    const { address, name: entryName, title } = entry as Record<string, unknown>
    const m = typeof address === "string" ? ADDRESS.exec(address.trim()) : null
    if (m && entryName === name) found = { episode: dirs[0], name, digest: m[1], ...(typeof title === "string" && title.trim() ? { title: title.trim() } : {}) }
  }
  return found
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
}

const STYLE = "html,body{margin:0;background:#111;color:#eee;font-family:system-ui,sans-serif}main{max-width:1100px;margin:0 auto;padding:16px}h1{font-size:1.15rem;font-weight:600;margin:4px 0 14px}video,img{display:block;width:100%;max-height:80vh;background:#000;border-radius:6px}audio{width:100%}nav{margin-top:12px;font-size:.95rem;display:flex;gap:18px;flex-wrap:wrap}a{color:#9cf}p{line-height:1.5}"

/**
 * A player's read URL lives MIADI_MEDIA_READ_SECONDS (data-fresh). Played or sought after most of that time, the
 * player asks the door again for a fresh one and goes back to the same second; on an error it does the same.
 * A browser reports an expired URL only after about 30 s of retries, so the page does not wait for it.
 */
const RESUME_SCRIPT = 'for(const m of document.querySelectorAll("video,audio")){const L=(+m.dataset.fresh||300)*1000,fresh=Math.max(L*0.8,L-60000);let loaded=Date.now(),want=false,t=0,last=0;const reload=(at,play)=>{loaded=Date.now();const s=m.getAttribute("src").replace(/[?&]r=\\d+/,"");m.addEventListener("loadedmetadata",()=>{m.currentTime=at;if(play)m.play().catch(()=>{})},{once:true});m.src=s+(s.includes("?")?"&":"?")+"r="+loaded};const stale=()=>Date.now()-loaded>fresh;m.addEventListener("timeupdate",()=>{t=m.currentTime});m.addEventListener("play",()=>{want=true;if(stale())reload(m.currentTime,true)});m.addEventListener("pause",()=>{want=false});m.addEventListener("seeking",()=>{t=m.currentTime;if(stale())reload(t,want)});m.addEventListener("error",()=>{const now=Date.now();if(now-last<10000)return;last=now;reload(t,want)})}'

export const PAGE_CSP = `default-src 'none'; media-src 'self' https:; img-src 'self' https: data:; style-src 'unsafe-inline'; script-src 'sha256-${createHash("sha256").update(RESUME_SCRIPT).digest("base64")}'; frame-ancestors 'self'`

/** The page of one piece: its title, a player whose source is the door, and the links it has. */
export function piecePage(o: { title: string; mime: string; src: string; episodeHref?: string; downloadHref?: string; freshSeconds?: number }): string {
  const title = escapeHtml(o.title)
  const src = escapeHtml(o.src)
  const kind = o.mime.split("/")[0]
  const fresh = o.freshSeconds && o.freshSeconds > 0 ? ` data-fresh="${Math.floor(o.freshSeconds)}"` : ""
  const player =
    kind === "video" ? `<video src="${src}"${fresh} controls playsinline preload="metadata"></video>`
    : kind === "audio" ? `<audio src="${src}"${fresh} controls preload="metadata"></audio>`
    : kind === "image" ? `<img src="${src}" alt="${title}">`
    : `<p><a href="${src}">${title}</a></p>`
  const links = [
    o.episodeHref ? `<a href="${escapeHtml(o.episodeHref)}">The episode's page</a>` : "",
    o.downloadHref ? `<a href="${escapeHtml(o.downloadHref)}">Download</a>` : "",
  ].filter(Boolean)
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>${title}</title><style>${STYLE}</style></head><body><main><h1>${title}</h1>${player}${links.length ? `<nav>${links.join("")}</nav>` : ""}</main>${kind === "video" || kind === "audio" ? `<script>${RESUME_SCRIPT}</script>` : ""}</body></html>`
}

/** The page a signed-in person sees for a name or version the episode does not store. */
export function notStoredPage(what: string, episodeHref?: string): string {
  const link = episodeHref ? `<nav><a href="${escapeHtml(episodeHref)}">The episode's page</a></nav>` : ""
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Not stored</title><style>${STYLE}</style></head><body><main><h1>This piece is not stored.</h1><p>${escapeHtml(what)}</p>${link}</main></body></html>`
}

/** The single directory of an episode in the chronicle, or null. */
export function episodeDirOf(root: string, episodeNumber: number): string | null {
  if (!existsSync(root)) return null
  const pattern = new RegExp(`^\\d{4}-\\d{2}-\\d{2}-episode-0*${episodeNumber}-`)
  const dirs = readdirSync(root).filter((d) => pattern.test(d))
  return dirs.length === 1 ? dirs[0] : null
}

/** The page a browser sees on the media host when its person is not signed in to Miadi. */
export function signInPage(appUrl: string, target: string): string {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Sign in to Miadi</title><style>${STYLE}</style></head><body><main><h1>This piece opens for a person signed in to Miadi.</h1><p><a href="${escapeHtml(appUrl)}/me">Sign in to Miadi</a>, then <a href="${escapeHtml(target)}">open this link again</a>.</p></main></body></html>`
}
