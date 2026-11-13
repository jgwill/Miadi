/**
 * `@miadi/llmops/keys` — where a host keeps the keys of the three tracing domains, and how
 * every Miadi tool reads them. Node only: it reads files.
 *
 * Decided 2026-11-12 (jgwill/Miadi#824): a domain's keys are secrets of the person or seat that
 * uses them, so they live at user level, in one file per user:
 *
 *   ~/.config/miadi/tracing.env        mode 0600, beside the other per-user files there
 *
 * `/etc/miadi/miadi.env` (the miadi-config deb) is read by every user and holds no secret by its
 * own rule. A value is taken from the first place that has it:
 *
 *   1. the environment
 *   2. the file named by $MIADI_TRACING_ENV
 *   3. ~/.config/miadi/tracing.env
 *   4. $MIADI_SRC/.env, where the keys lived before 2026-11-12, so a host that has not moved still reads
 *
 * Files are read as literal KEY=VALUE lines, never sourced. No value is returned to a caller that
 * asks where a key came from, and nothing here prints one.
 */

import { chmodSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join } from "node:path"
import { DOMAINS, DOMAIN_LABELS, type Domain } from "./vocabulary.js"

/** The three names each domain carries: `<DOMAIN>_LANGFUSE_PUBLIC_KEY`, `_SECRET_KEY`, `_BASE_URL`. */
export const DOMAIN_KEY_SUFFIXES = ["LANGFUSE_PUBLIC_KEY", "LANGFUSE_SECRET_KEY", "LANGFUSE_BASE_URL"] as const

export const domainKeyNames = (domain: Domain): string[] => DOMAIN_KEY_SUFFIXES.map((s) => `${domain.toUpperCase()}_${s}`)

/** The per-user file, `~/.config/miadi/tracing.env` (XDG_CONFIG_HOME honoured). */
export function userTracingEnvFile(env: NodeJS.ProcessEnv = process.env): string {
  return join(env.XDG_CONFIG_HOME || join(env.HOME || homedir(), ".config"), "miadi", "tracing.env")
}

/** The files read after the environment, in order. A file that does not exist is skipped. */
export function tracingEnvFiles(env: NodeJS.ProcessEnv = process.env): string[] {
  const files = [env.MIADI_TRACING_ENV, userTracingEnvFile(env), env.MIADI_SRC ? join(env.MIADI_SRC, ".env") : undefined]
  return files.filter((f, i): f is string => Boolean(f) && files.indexOf(f) === i)
}

/** One file's KEY=VALUE lines, read literally: no `$VAR`, no command, surrounding quotes dropped. */
export function readEnvFile(file: string): Record<string, string> {
  const out: Record<string, string> = {}
  let text: string
  try {
    text = readFileSync(file, "utf8")
  } catch {
    return out
  }
  for (const line of text.split("\n")) {
    const m = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
    if (!m || m[1] in out) continue
    out[m[1]] = m[2].trim().replace(/^(['"])(.*)\1$/, "$2")
  }
  return out
}

export type KeySource = { kind: "environment" } | { kind: "file"; file: string }

export interface DomainKeyState {
  domain: Domain
  label: string
  /** True when the public and the secret key are both found. */
  configured: boolean
  /** Where each name was found, or null when it was not. Never a value. */
  sources: Record<string, KeySource | null>
}

/**
 * The environment with every domain key the files hold filled in where the environment lacks it.
 * Pass the result to `createLlmopsService({ env })`, `LangfuseProvider` or a child process.
 */
export function loadTracingEnv(env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const out: NodeJS.ProcessEnv = { ...env }
  const files = tracingEnvFiles(env).map(readEnvFile)
  for (const domain of DOMAINS) {
    for (const name of domainKeyNames(domain)) {
      if (out[name]) continue
      const hit = files.find((f) => f[name])
      if (hit) out[name] = hit[name]
    }
  }
  return out
}

/** Which domains are configured on this host, and where each name was found. */
export function domainKeyStates(env: NodeJS.ProcessEnv = process.env): DomainKeyState[] {
  const files = tracingEnvFiles(env).map((file) => ({ file, values: readEnvFile(file) }))
  return DOMAINS.map((domain) => {
    const sources: Record<string, KeySource | null> = {}
    for (const name of domainKeyNames(domain)) {
      if (env[name]) sources[name] = { kind: "environment" }
      else {
        const hit = files.find((f) => f.values[name])
        sources[name] = hit ? { kind: "file", file: hit.file } : null
      }
    }
    const [pub, sec] = domainKeyNames(domain)
    return { domain, label: DOMAIN_LABELS[domain].en, configured: Boolean(sources[pub] && sources[sec]), sources }
  })
}

/**
 * The environment a Langfuse client of one domain runs in: that domain's three values under the
 * names the provider's own SDK and coaia read (`LANGFUSE_PUBLIC_KEY`, `_SECRET_KEY`, `_BASE_URL`).
 * Null when the domain has no public or secret key.
 */
export function langfuseEnvFor(domain: Domain, env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv | null {
  const loaded = loadTracingEnv(env)
  const [pub, sec, base] = domainKeyNames(domain).map((n) => loaded[n])
  if (!pub || !sec) return null
  const out: NodeJS.ProcessEnv = { ...env, LANGFUSE_PUBLIC_KEY: pub, LANGFUSE_SECRET_KEY: sec }
  delete out.LANGFUSE_HOST
  if (base) out.LANGFUSE_BASE_URL = base
  else delete out.LANGFUSE_BASE_URL
  return out
}

/** The file `llmops domains --init` writes: the nine names, no value, mode 0600. */
export function tracingEnvTemplate(): string {
  const lines = [
    "# ~/.config/miadi/tracing.env — this user's keys for the Miadi Factory's three tracing domains.",
    "# Plain KEY=VALUE, never sourced. Mode 0600. Read by @miadi/llmops/keys (llmops domains), miadi-run",
    "# and scripts/tracing-domain.sh. One Langfuse project per domain: Project Settings > API Keys.",
    "",
  ]
  for (const domain of DOMAINS) {
    lines.push(`# ${DOMAIN_LABELS[domain].en}`)
    for (const name of domainKeyNames(domain)) lines.push(`${name}=${name.endsWith("BASE_URL") ? "https://cloud.langfuse.com" : ""}`)
    lines.push("")
  }
  return lines.join("\n")
}

/** Writes the template when the file does not exist. Never overwrites. Returns whether it wrote. */
export function initUserTracingEnv(env: NodeJS.ProcessEnv = process.env): { file: string; written: boolean } {
  const file = userTracingEnvFile(env)
  if (existsSync(file)) return { file, written: false }
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 })
  writeFileSync(file, tracingEnvTemplate(), { mode: 0o600 })
  chmodSync(file, 0o600)
  return { file, written: true }
}

/** True when a file holding keys can be read by its group or by others. */
export function tooOpen(file: string): boolean {
  try {
    return (statSync(file).mode & 0o077) !== 0
  } catch {
    return false
  }
}
