// A host that reaches only named paths. The writing host (lib/writing-host.mjs) and the
// explorer host (lib/explorer-host.mjs) are both made of this (jgwill/Miadi#780, #966).
//
// The restriction is made of host-conditioned rewrites, not of the middleware. The
// middleware's matcher skips /api, and it has to: a request a proxy runs on has its body
// buffered up to 10 MB (next/dist/docs, proxyClientMaxBodySize), so widening the matcher
// would cut long uploads on every host, with the variable unset too. A rewrite costs a
// request nothing. It is read when the application is built (routes-manifest.json), so
// a host takes effect with the first build that sees its variable.
//
// Plain ESM with no imports: next.config.mjs, the app and the tests all read this file.

/** @returns {string | null} a host's name from its variable, lowercase, or null when none is named */
export function hostNameFrom(value) {
  const name = value?.trim().toLowerCase()
  return name ? name : null
}

/**
 * Whether a Host header names this host. Host, as Next's own `has: host` reads it, so what
 * the rewrites restrict and what the pages ask never disagree.
 * @param {string | null | undefined} hostHeader
 * @param {string | null} name
 */
export function isThisHost(hostHeader, name) {
  if (!name || !hostHeader) return false
  return hostHeader.split(":", 1)[0].trim().toLowerCase() === name
}

/** Next's `has` for one host, its dots read as dots. */
export function onThisHost(name) {
  return [{ type: "host", value: name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") }]
}

/**
 * Next's beforeFiles rewrites for a restricted host: `/` goes to the landing, and what the
 * host does not reach goes to a path no page answers, so Next renders its 404 there.
 * @param {string} name
 * @param {{ landing: string, reaches: string[], refused: string }} shape each of `reaches` is a regex over the path without its leading slash
 */
export function restrictedHostRewrites(name, { landing, reaches, refused }) {
  const has = onThisHost(name)
  return [
    { source: "/", has, destination: landing },
    { source: `/:path((?!${reaches.join("|")}).*)`, has, destination: refused },
  ]
}
