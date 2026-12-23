#!/usr/bin/env node
// chronicle-visitor-read.mjs — read every public chronicle route as a visitor, and refuse an answer
// that describes the host (jgwill/Miadi#1361).
//
//   node scripts/ops/chronicle-visitor-read.mjs [--base http://localhost:3335] [--episodes 594,587]
//
// The routes come from app/api/chronicle/, so a new one is read without being named here. No token and
// no cookie is sent. On this host the API trusts a plain loopback caller (lib/api-gate.ts), so a
// loopback base is asked with a forwarding header that says the request came from outside. The public
// address is asked without it: Cloudflare refuses that header from a client (403, error 1000).
//
//   everywhere            no URL to a private host, no private network address, no path of the host
//   an episode's proof    the same, and no URL, no address and no absolute path at all in its stages,
//                         its identity and the actions it still owes
//
// It prints the route and the field, never the value. Exit 0: nothing found. 1: a field describes the
// host. 2: a route did not answer, so nothing is proven.

import { existsSync, readdirSync, readFileSync } from "node:fs"
import { dirname, join, relative } from "node:path"
import { fileURLToPath } from "node:url"

const HERE = dirname(fileURLToPath(import.meta.url))
const ROUTES = join(HERE, "..", "..", "app", "api", "chronicle")
/** What makes the API see a caller from outside. The address is one reserved for documentation. */
export function visitorHeaders(base) {
  const local = /^(?:localhost|127(?:\.\d{1,3}){3}|\[::1\])$/.test(new URL(base).hostname)
  return { accept: "application/json", ...(local ? { "cf-connecting-ip": "203.0.113.7" } : {}) }
}

const PRIVATE_ADDRESS = /(?<![\d.])(?:127|10)(?:\.\d{1,3}){3}(?![\d.])|(?<![\d.])192\.168(?:\.\d{1,3}){2}(?![\d.])|(?<![\d.])172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}(?![\d.])|(?<![\d.])100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])(?:\.\d{1,3}){2}(?![\d.])|https?:\/\/localhost\b|\.ts\.net\b/i
const HOST_PATH = /(?<![\w.:/-])\/(?:srv|home|a|src|workspace|etc|usr|opt|tmp|var|mnt|media|root)\/[\w.@-]/
const ANY_ADDRESS = /[a-z][a-z0-9+.-]*:\/\/|\blocalhost\b|(?<![\d.])\d{1,3}(?:\.\d{1,3}){3}(?![\d.])/i
const ANY_PATH = /(?<![\w.])\/(?!api\/)[\w.@-]+\//
/** The fields the factory writes in an episode's proof. Its manifest is what people wrote. */
const PROOF_FIELD = /^\.(?:closing|identity|owedActions|drift)\b/

/** The GET routes a visitor can ask with an episode, or with nothing. */
export function publicRoutes(root = ROUTES) {
  const found = []
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, entry.name)
      if (entry.isDirectory()) walk(path)
      else if (entry.name === "route.ts" && /export (?:async function|const) GET\b/.test(readFileSync(path, "utf8"))) {
        found.push(`/api/chronicle/${relative(root, dir)}`.replace(/\/$/, ""))
      }
    }
  }
  if (existsSync(root)) walk(root)
  return found.filter((route) => !/\[(?!ref\])/.test(route)).sort()
}

/** Every text of an answer, with the field it stands in. */
function* texts(value, field = "") {
  if (typeof value === "string") yield [field, value]
  else if (Array.isArray(value)) for (const item of value) yield* texts(item, `${field}[]`)
  else if (value && typeof value === "object") for (const [key, item] of Object.entries(value)) yield* texts(item, `${field}.${key}`)
}

/** The fields of one answer that describe the host. */
export function hostFields(answer, { proof = false } = {}) {
  const found = new Set()
  for (const [field, text] of texts(answer)) {
    const strict = proof && PROOF_FIELD.test(field)
    if (PRIVATE_ADDRESS.test(text) || (strict && ANY_ADDRESS.test(text))) found.add(`${field} holds an address`)
    if (HOST_PATH.test(text) || (strict && ANY_PATH.test(text))) found.add(`${field} holds a path`)
  }
  return [...found]
}

export async function readAsVisitor({ base, episodes, routes = publicRoutes(), fetchImpl = fetch }) {
  const asked = routes.flatMap((route) =>
    route.includes("[ref]") ? episodes.map((episode) => ({ route, path: route.replace("[ref]", encodeURIComponent(episode)) })) : [{ route, path: route }],
  )
  const results = []
  const headers = visitorHeaders(base)
  const next = async () => {
    for (let one = asked.shift(); one; one = asked.shift()) {
      try {
        const response = await fetchImpl(new URL(one.path, base), { headers, redirect: "manual", signal: AbortSignal.timeout(50_000) })
        const text = await response.text()
        let answer = null
        try {
          answer = JSON.parse(text)
        } catch {
          // an image or a page: not an answer of the API
        }
        results.push({ ...one, status: response.status, fields: hostFields(answer, { proof: one.route === "/api/chronicle/episodes/[ref]" }) })
      } catch (error) {
        results.push({ ...one, status: 0, fields: [], error: error instanceof Error ? error.name : "failed" })
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, next))
  return results.sort((a, b) => a.path.localeCompare(b.path))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const option = (name, fallback) => {
    const at = process.argv.indexOf(`--${name}`)
    return at > 0 ? process.argv[at + 1] : fallback
  }
  const base = option("base", "http://localhost:3335")
  const episodes = option("episodes", "594,587,596").split(",").map((e) => e.trim()).filter(Boolean)
  const results = await readAsVisitor({ base, episodes })
  const leaks = results.filter((r) => r.fields.length)
  const silent = results.filter((r) => r.status === 0 || r.status >= 500)
  // The proof itself must have been read, or a wall of 404 would pass.
  const proofs = results.filter((r) => r.route === "/api/chronicle/episodes/[ref]" && r.status === 200)
  for (const r of leaks) console.log(`HOST  ${r.path}  ${r.fields.join(", ")}`)
  for (const r of silent) console.log(`NONE  ${r.path}  ${r.status || r.error}`)
  if (!proofs.length) console.log("NONE  no episode's proof was read")
  console.log(`${results.length} answers read as a visitor at ${base}: ${leaks.length} describe the host, ${silent.length} did not answer`)
  process.exitCode = leaks.length ? 1 : silent.length || !proofs.length ? 2 : 0
}
