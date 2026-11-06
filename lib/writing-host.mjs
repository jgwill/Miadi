// A place only for writing: one host that reaches the Author's Desk and nothing else
// (Episode 567, rispecs/writing-subdomain, S1; jgwill/Miadi#780).
//
// MIADI_WRITING_HOST names the host. Unset, every function here answers as if the
// feature did not exist, and next.config.mjs gains no route at all.
//
// The restriction is made of host-conditioned rewrites, not of the middleware. The
// middleware's matcher skips /api, and it has to: a request a proxy runs on has its body
// buffered up to 10 MB (next/dist/docs, proxyClientMaxBodySize), so widening the matcher
// would cut long uploads on every host, with the variable unset too. A rewrite costs a
// request nothing. It is read when the application is built (routes-manifest.json), so
// the host takes effect with the first build that sees the variable.
//
// Plain ESM with no imports: next.config.mjs, the app and the tests all read this file.

// Same default as @miadi/connector's config: the factory's public front.
const DEFAULT_FACTORY_ORIGIN = "https://miadi.sanctuaireagentique.com"

/**
 * What that host reaches, each a regex over the path without its leading slash.
 * Everything else answers 404 there and keeps working on every other host.
 */
const REACHES = [
  "_next/", // the build's assets
  "__nextjs", // next dev's own endpoints; nothing answers to it in production
  "ncp/desk(?:/|$)", // the desk's pages, the landing among them (S2)
  "me$", // sign-in (S3)
  "api/ncp/desk/[^/]+(?:/(?!pinned(?:/|$))|$)", // the desk's doors, without what seats hold (S6)
  "api/ncp/session$", // enabling this browser with a studio token, from the desk's read door
  "api/identity/(?:me|login|tokens)$", // /me
  "api/circles/[^/]+/members$", // /me: leaving a circle
  "icon\\.svg$",
  "icon-(?:dark|light)-32x32\\.png$",
  "apple-icon\\.png$",
  "favicon\\.ico$",
  "robots\\.txt$",
]

/** Marks a door request that came from the writing host (`?from=`). */
export const FROM_WRITING_HOST = "writing-host"

/** The path the host's refusals rewrite to. No page answers it, so Next renders its 404. */
const NOT_ON_THIS_HOST = "/writing-host/not-on-this-host"

/** @returns {string | null} the writing host's name, lowercase, or null when none is named */
export function writingHostName(env = process.env) {
  const value = env.MIADI_WRITING_HOST?.trim().toLowerCase()
  return value ? value : null
}

/**
 * Whether a Host header names the writing host. Host, as Next's own `has: host` reads it,
 * so what the rewrites restrict and what the chrome hides never disagree.
 * @param {string | null | undefined} hostHeader
 */
export function isWritingHost(hostHeader, env = process.env) {
  const name = writingHostName(env)
  if (!name || !hostHeader) return false
  return hostHeader.split(":", 1)[0].trim().toLowerCase() === name
}

/**
 * Where a person goes for anything outside the writing host: the factory's public front.
 * @returns {string} an origin with no trailing slash
 */
export function factoryOrigin(env = process.env) {
  const configured = env.MIADI_PUBLIC_URL?.trim().replace(/\/+$/, "")
  if (!configured) return DEFAULT_FACTORY_ORIGIN
  // A public URL set to the writing host itself would send every link back here.
  try {
    if (new URL(configured).hostname.toLowerCase() === writingHostName(env)) return DEFAULT_FACTORY_ORIGIN
  } catch {
    return DEFAULT_FACTORY_ORIGIN
  }
  return configured
}

function onThisHost(name) {
  return [{ type: "host", value: name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") }]
}

/**
 * Next's beforeFiles rewrites for the host: `/` goes to the landing, what the host does
 * not reach goes nowhere. Empty when no host is named.
 */
export function writingHostRewrites(env = process.env) {
  const name = writingHostName(env)
  if (!name) return []
  const has = onThisHost(name)
  return [
    { source: "/", has, destination: "/ncp/desk" },
    { source: `/:path((?!${REACHES.join("|")}).*)`, has, destination: NOT_ON_THIS_HOST },
  ]
}

/**
 * The open door answers at the factory: a citation opened at the desk leaves the writing
 * host for the page it names, query kept. The cookie is host-only, so a person signed in
 * here may be a visitor there: the marker lets the door say so instead of "not found".
 * Empty when no host is named.
 */
export function writingHostRedirects(env = process.env) {
  const name = writingHostName(env)
  if (!name) return []
  return [
    {
      source: "/api/chronicle/open",
      has: onThisHost(name),
      destination: `${factoryOrigin(env)}/api/chronicle/open?from=${FROM_WRITING_HOST}`,
      permanent: false,
    },
  ]
}

/**
 * The episode folder of the desk this author opened last, from the state the Latest panel
 * keeps (`<episode folder>|<desk key>`: `{ last, before }`, or a bare time in older
 * entries), or null when they have opened none. Different from `lastOpened`, which is
 * asked about one episode and answers when, not where.
 * @param {Record<string, unknown>} seen
 * @param {string} key
 * @returns {string | null}
 */
export function lastOpenedDeskIn(seen, key) {
  const suffix = `|${key}`
  let folder = null
  let newest = -Infinity
  for (const [id, value] of Object.entries(seen)) {
    if (!id.endsWith(suffix)) continue
    const last = typeof value === "string" ? value : value && typeof value === "object" ? value.last : null
    const at = typeof last === "string" ? Date.parse(last) : NaN
    if (!Number.isNaN(at) && at > newest) {
      newest = at
      folder = id.slice(0, -suffix.length)
    }
  }
  return folder
}
