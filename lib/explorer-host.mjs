// A place to read and answer what could become an episode: one host that reaches the
// explorations and sign-in, and nothing else (`_staging_for_new_episodes/
// production-context-host-261107/host.rispec.md`, S1 and S5; jgwill/Miadi#966).
//
// MIADI_EXPLORER_HOST names the host. Unset, every function here answers as if the feature
// did not exist, and next.config.mjs gains no route at all.
//
// MIADI_EXPLORER_READERS lists the person ids who may read, comma-separated. It is one
// person until jgwill/Miadi#962 settles more. Unset, nobody may. A shared token is no person.
//
// MIADI_EXPLORER_CEREMONY names the ceremony an answer is spoken in. Unset, an answer is
// kept in its folder and the page says the circle has not heard it.
//
// Plain ESM: next.config.mjs, the app and the tests all read this file.

import { hostNameFrom, isThisHost, restrictedHostRewrites } from "./restricted-host.mjs"

/**
 * What that host reaches, each a regex over the path without its leading slash.
 * Everything else answers 404 there and keeps working on every other host.
 */
const REACHES = [
  "_next/", // the build's assets
  "__nextjs", // next dev's own endpoints; nothing answers to it in production
  "explorer(?:/|$)", // the list and the reader
  "me$", // sign-in
  "api/chronicle/staging(?:/|$)", // the reading door, the answers and the transcription
  "api/identity/(?:me|login|tokens)$", // /me
  "api/circles/[^/]+/members$", // /me: leaving a circle
  "icon\\.svg$",
  "icon-(?:dark|light)-32x32\\.png$",
  "apple-icon\\.png$",
  "favicon\\.ico$",
  "robots\\.txt$",
]

/** The path the host's refusals rewrite to. No page answers it, so Next renders its 404. */
const NOT_ON_THIS_HOST = "/explorer-host/not-on-this-host"

/** @returns {string | null} the explorer host's name, lowercase, or null when none is named */
export function explorerHostName(env = process.env) {
  return hostNameFrom(env.MIADI_EXPLORER_HOST)
}

/** @param {string | null | undefined} hostHeader */
export function isExplorerHost(hostHeader, env = process.env) {
  return isThisHost(hostHeader, explorerHostName(env))
}

/** Next's beforeFiles rewrites for the host. Empty when no host is named. */
export function explorerHostRewrites(env = process.env) {
  const name = explorerHostName(env)
  return name ? restrictedHostRewrites(name, { landing: "/explorer", reaches: REACHES, refused: NOT_ON_THIS_HOST }) : []
}

/** @returns {string[]} the person ids who may read and answer */
export function explorerReaders(env = process.env) {
  return (env.MIADI_EXPLORER_READERS ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean)
}

/**
 * Whether this identity may read and answer. A shared token is no person.
 * @param {{ system?: unknown, person?: { id?: string } } | null | undefined} identity
 */
export function mayReadExplorations(identity, env = process.env) {
  if (!identity || identity.system || !identity.person?.id) return false
  return explorerReaders(env).includes(identity.person.id)
}

/** @returns {string | null} the ceremony an answer is spoken in */
export function explorerCeremony(env = process.env) {
  return env.MIADI_EXPLORER_CEREMONY?.trim() || null
}
