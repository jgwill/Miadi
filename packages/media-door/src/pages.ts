/**
 * What a browser sees at media.sanctuaireagentique.com: a page for one piece, whose player reads the bytes from the
 * door (which sends that request to the provider), the page that asks a person to sign in, and the short address an
 * episode gives a piece (/<episode number>/<name>), read from the `media:` entries of its episode.yaml.
 */

import { createHash } from "node:crypto"
import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs"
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
  /** True for the version of a film that is in force: the one its page in the Chronicle plays. */
  inForce?: boolean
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

const isFolder = (at: string) => lstatSync(at, { throwIfNoEntry: false })?.isDirectory() === true
const isFile = (at: string) => lstatSync(at, { throwIfNoEntry: false })?.isFile() === true

/**
 * The film records of an episode: film/<folder>/film.json, schema miadi.film.v1. A linked folder or file is not one
 * of them, and a record that cannot be read, or a version that is not an object, is left out alone.
 */
export function filmRecords(episodeDir: string): FilmRecord[] {
  const films = path.join(episodeDir, "film")
  if (!isFolder(films)) return []
  let folders: string[]
  try {
    folders = readdirSync(films)
  } catch {
    return []
  }
  return folders.flatMap((folder) => {
    const file = path.join(films, folder, "film.json")
    if (!isFolder(path.join(films, folder)) || !isFile(file)) return []
    try {
      const record = JSON.parse(readFileSync(file, "utf8")) as FilmRecord
      if (!record || record.schema !== "miadi.film.v1") return []
      const versions = Array.isArray(record.versions) ? record.versions.filter((v) => v && typeof v === "object") : []
      return [{ ...record, versions }]
    } catch {
      return []
    }
  })
}

const text = (value: unknown): string | undefined => (typeof value === "string" && value.trim() ? value.trim() : undefined)
const filmsNamed = (episodeDir: string, name: string) => filmRecords(episodeDir).filter((f) => f.name === name || f.short === name)

/** What a signed-in person reads when a short address opens nothing. */
export function whyNothingOpens(root: string | undefined, episodeNumber: number, name: string, version?: string): string {
  const dir = root ? episodeDirOf(root, episodeNumber) : null
  const same = dir && root ? filmsNamed(path.join(root, dir), name).length : 0
  if (same > 1) return `${same === 2 ? "Two" : same} films of Episode ${episodeNumber} are named ${name}, so this address opens none of them. Open the one you want from the episode's page.`
  return version ? `Episode ${episodeNumber} has no stored file for version ${version} of ${name}.` : `Episode ${episodeNumber} stores nothing named ${name}.`
}

/**
 * The piece an episode names `name` under `media:`. When several entries carry the name, the last one written is
 * the one its page shows: a new version is a new entry, or the old entry's address replaced. A name that two films
 * carry opens neither.
 */
export function resolveNamedPiece(root: string, episodeNumber: number, name: string, version?: string): NamedPiece | null {
  if (!PIECE_NAME.test(name) || (version !== undefined && !VERSION.test(version)) || !existsSync(root)) return null
  const dir = episodeDirOf(root, episodeNumber)
  if (!dir) return null
  // A film's name or its short name: the version in force, or the one named, when it is stored (versions[].media).
  const films = filmsNamed(path.join(root, dir), name)
  if (films.length > 1) return null
  const film = films[0]
  if (film) {
    const wanted = version ?? film.in_force?.version
    const v = film.versions?.find((x) => x.version === wanted)
    const m = typeof v?.media === "string" ? ADDRESS.exec(v.media.trim()) : null
    if (!v || !m) return null
    const called = text(film.name) ?? name
    return { episode: dir, name: called, digest: m[1], version: v.version, inForce: v.version === film.in_force?.version, title: `${text(film.title) ?? called}, ${v.version}` }
  }
  if (version !== undefined) return null
  const file = path.join(root, dir, "episode.yaml")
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
    if (m && entryName === name) found = { episode: dir, name, digest: m[1], ...(typeof title === "string" && title.trim() ? { title: title.trim() } : {}) }
  }
  return found
}

export function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string)
}

const STYLE = "html,body{margin:0;background:#111;color:#eee;font-family:system-ui,sans-serif}main{max-width:1100px;margin:0 auto;padding:16px}h1{font-size:1.15rem;font-weight:600;margin:4px 0 14px}video,img{display:block;width:100%;max-height:80vh;background:#000;border-radius:6px}audio{width:100%}nav{margin-top:12px;font-size:.95rem;display:flex;gap:18px;flex-wrap:wrap}a{color:#9cf}p{line-height:1.5}#said{margin:12px 0 0}#said a{display:inline-block;padding:8px 0}"

/** Why a piece does not play now, for the page's script and for a page of its own. `open`: the words of a link that opens the piece again. */
export interface Reading {
  state: "ready" | "signed_out" | "closed" | "missing" | "storage" | "miadi" | "error"
  say: string
  open?: string
}

export const READINGS: Record<Reading["state"], Reading> = {
  ready: { state: "ready", say: "This browser could not open it. Open it again, or in another browser.", open: "Open it again" },
  signed_out: { state: "signed_out", say: "Your sign-in ended.", open: "Sign in again and go on" },
  closed: { state: "closed", say: "This link does not open, or no longer does. Ask for a new one." },
  missing: { state: "missing", say: "This piece is not in the storage. Tell whoever gave you this address." },
  storage: { state: "storage", say: "The storage does not answer. Wait a minute, then open it again.", open: "Open it again" },
  miadi: { state: "miadi", say: "Miadi does not answer. Wait a minute, then open it again.", open: "Open it again" },
  error: { state: "error", say: "Something went wrong here. Wait a minute, then open it again. If it happens again, tell whoever gave you this address.", open: "Open it again" },
}

/**
 * The page's player. A read URL lives MIADI_MEDIA_READ_SECONDS (data-fresh). Played or sought after most of that
 * time, the player asks the door again for a fresh one and goes back to the same second. It does the same on an
 * error. When that fails too, or when nothing comes for some seconds, the script asks the door what is wrong (?check=1) and writes that one sentence, with a link that
 * keeps the second (#t=40). The sentence goes away if the film plays after all.
 */
const PLAYER_SCRIPT = String.raw`(()=>{const m=document.querySelector("video,audio,img"),out=document.getElementById("said");if(!m||!out)return;
const film=m.tagName!=="IMG",src=m.getAttribute("src"),at=+(/^#t=(\d+)$/.exec(location.hash)||[])[1]||0;
const life=(+m.dataset.fresh||300)*1000,fresh=Math.max(life*.8,life-60000);
let loaded=Date.now(),want=false,t=at,moving=film&&at>0,tried=0,timer=0,asking=false;
const clock=s=>{const h=Math.floor(s/3600),n=Math.floor(s/60)%60,p=x=>String(x).padStart(2,"0");return(h?h+":"+p(n):n)+":"+p(Math.floor(s)%60)};
const quiet=()=>{clearTimeout(timer);out.textContent=""};
const say=r=>{out.textContent=r.say+" ";if(!r.open)return;const a=document.createElement("a"),s=Math.floor(t);
a.textContent=r.open+(s>0?" at "+clock(s):"");a.href=location.pathname+"?again="+Date.now()+(s>0?"#t="+s:"");out.append(a)};
const ask=async broken=>{if(asking)return;asking=true;let r;
try{r=await(await fetch(src.replace("raw=1","check=1"),{cache:"no-store"})).json()}catch{r={state:"door",say:"The media host does not answer. Wait a minute, then open it again.",open:"Open it again"}}
asking=false;if(r.state!=="ready"||broken)say(r);else wait(15000)};
const wait=ms=>{clearTimeout(timer);timer=setTimeout(()=>{if(film&&m.readyState<(want?3:1)&&!m.error)ask(false)},ms)};
const place=play=>{if(t>0)m.currentTime=t;moving=false;if(play)m.play().catch(()=>{})};
const reload=play=>{loaded=tried=Date.now();moving=true;m.addEventListener("loadedmetadata",()=>place(play),{once:true});m.src=src+"&r="+loaded;wait(6000)};
const fail=()=>{if(film&&Date.now()-tried>10000)reload(want);else ask(true)};
m.addEventListener("error",fail);
if(!film){if(m.complete&&!m.naturalWidth)fail();return}
const stale=()=>Date.now()-loaded>fresh;
m.addEventListener("timeupdate",()=>{if(moving||m.readyState<1)return;t=m.currentTime;if(!m.paused&&m.readyState>2)quiet()});
m.addEventListener("play",()=>{want=true;if(stale())reload(true)});
m.addEventListener("pause",()=>{if(!moving)want=false});
m.addEventListener("seeking",()=>{if(moving)return;t=m.currentTime;if(stale())reload(want)});
m.addEventListener("waiting",()=>wait(6000));
m.addEventListener("loadedmetadata",quiet);
if(at){if(m.readyState>0)place(false);else m.addEventListener("loadedmetadata",()=>{if(moving)place(false)},{once:true})}
if(m.error)fail();else if(m.readyState<1)wait(6000)})()`.replace(/\n/g, "")

/** On a page that opens a piece again: the link keeps the second the address carries. */
const AGAIN_SCRIPT = `if(/^#t=\\d+$/.test(location.hash))for(const a of document.querySelectorAll("a[data-again]"))a.hash=location.hash`

const hashOf = (script: string) => `'sha256-${createHash("sha256").update(script).digest("base64")}'`

export const PAGE_CSP = `default-src 'none'; media-src 'self' https:; img-src 'self' https: data:; connect-src 'self'; style-src 'unsafe-inline'; script-src ${hashOf(PLAYER_SCRIPT)} ${hashOf(AGAIN_SCRIPT)}; frame-ancestors 'self'`
export const EMBED_CSP = `default-src 'self'; media-src * blob:; img-src * data:; style-src 'unsafe-inline'; script-src ${hashOf(PLAYER_SCRIPT)}; frame-ancestors *`

function player(o: { title: string; mime: string; src: string; freshSeconds?: number }): string {
  const title = escapeHtml(o.title)
  const src = escapeHtml(o.src)
  const kind = o.mime.split("/")[0]
  const fresh = o.freshSeconds && o.freshSeconds > 0 ? ` data-fresh="${Math.floor(o.freshSeconds)}"` : ""
  const media =
    kind === "video" ? `<video src="${src}"${fresh} controls playsinline preload="metadata"></video>`
    : kind === "audio" ? `<audio src="${src}"${fresh} controls preload="metadata"></audio>`
    : kind === "image" ? `<img src="${src}" alt="${title}">`
    : undefined
  return media ? `${media}<p id="said" role="status"></p><script>${PLAYER_SCRIPT}</script>` : `<p><a href="${src}">${title}</a></p>`
}

const page = (title: string, body: string, style = STYLE) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="referrer" content="no-referrer"><title>${escapeHtml(title)}</title><style>${style}</style></head><body>${body}</body></html>`

/** The page of one piece: its title, a player whose source is the door, and the links it has. */
export function piecePage(o: { title: string; mime: string; src: string; bookHref?: string; episodeHref?: string; downloadHref?: string; freshSeconds?: number }): string {
  const links = [
    // A tab of its own, so the film keeps its place.
    o.bookHref ? `<a href="${escapeHtml(o.bookHref)}" target="_blank" rel="noopener">Its book</a>` : "",
    o.episodeHref ? `<a href="${escapeHtml(o.episodeHref)}">The episode's page</a>` : "",
    o.downloadHref ? `<a href="${escapeHtml(o.downloadHref)}">Download</a>` : "",
  ].filter(Boolean)
  return page(o.title, `<main><h1>${escapeHtml(o.title)}</h1>${player(o)}${links.length ? `<nav>${links.join("")}</nav>` : ""}</main>`)
}

/** A share's player alone, for another page to hold. */
export function embedPage(o: { title: string; mime: string; src: string; freshSeconds?: number }): string {
  return page(o.title, player(o), "html,body{margin:0;height:100%;background:#000;color:#eee;font-family:system-ui,sans-serif}body{display:flex;flex-direction:column;align-items:center;justify-content:center}video,img{max-width:100%;max-height:100vh}audio{width:min(640px,94vw)}a{color:#9cf}p{margin:8px}p:empty{display:none}")
}

/** A page that says what happened, the one thing to do, and gives the link that does it. */
export function saidPage(o: { title: string; say?: string; again?: { href: string; label: string }; episodeHref?: string }): string {
  const again = o.again ? `<a data-again href="${escapeHtml(o.again.href)}">${escapeHtml(o.again.label)}</a>` : ""
  const episode = o.episodeHref ? `<a href="${escapeHtml(o.episodeHref)}">The episode's page</a>` : ""
  return page(o.title, `<main><h1>${escapeHtml(o.title)}</h1>${o.say ? `<p>${escapeHtml(o.say)}</p>` : ""}${again || episode ? `<nav>${again}${episode}</nav>` : ""}</main>${again ? `<script>${AGAIN_SCRIPT}</script>` : ""}`)
}

/** The same, for a piece that cannot be read now: its first sentence is the title. */
export function readingPage(reading: Reading, href?: string): string {
  const [title, ...rest] = reading.say.split(/(?<=\.) /)
  return saidPage({ title, say: rest.join(" "), again: href && reading.open ? { href, label: "Open it again" } : undefined })
}

/**
 * Where the book of a film opens in the app, when one is kept for that very file (lib/film-book.mjs in jgwill/Miadi:
 * `<booksDir>/<sha256 of the film>/book.html`). The app asks again who may open it.
 */
export function bookHrefOf(booksDir: string | undefined, appUrl: string, episodeNumber: number, piece: NamedPiece): string | undefined {
  if (!booksDir || !piece.inForce || !isFile(path.join(booksDir, piece.digest, "book.html"))) return undefined
  return `${appUrl}/chronicle/film/${episodeNumber}/${piece.name}/book`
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
  return page("Sign in to Miadi", `<main><h1>This piece opens for a person signed in to Miadi.</h1><p><a href="${escapeHtml(appUrl)}/me">Sign in to Miadi</a>, then <a data-again href="${escapeHtml(target)}">open this link again</a>.</p></main><script>${AGAIN_SCRIPT}</script>`)
}
