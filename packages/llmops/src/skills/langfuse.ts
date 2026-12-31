/**
 * The first adapter: Langfuse's skill management (`/api/public/skills`), one project per domain.
 *
 * Ported from coaiajs (`src/langfuse/skills.ts`, 0.11.0, MIT): the same endpoints, the same rule that
 * a version is every file sent whole, and the same check of each file against the hash of its
 * manifest. What differs is what a server needs: keys per domain instead of one global client,
 * records instead of printed text, files in memory instead of a folder, and every page of a list.
 */

import { langfuseDomainKeys } from "@miadi/tracing-langfuse"
import { DOMAINS, type Domain } from "../vocabulary.js"
import { providerFileHash, SKILL_LIMITS, type SkillFile } from "./package.js"
import { SkillRegistryError, type RegistrySkill, type RegistrySkillVersion, type SkillRegistry } from "./registry.js"

export interface LangfuseSkillRegistryOptions {
  env?: NodeJS.ProcessEnv
  fetch?: typeof fetch
  /** Milliseconds before a call is abandoned. Default 15000. */
  timeoutMs?: number
}

type Rec = Record<string, unknown>
const rec = (v: unknown): Rec => (typeof v === "object" && v !== null ? (v as Rec) : {})
const texts = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [])

export function langfuseSkillRegistry(options: LangfuseSkillRegistryOptions = {}): SkillRegistry {
  const env = options.env ?? process.env
  const doFetch = options.fetch ?? fetch
  const timeoutMs = options.timeoutMs ?? 15_000

  async function call(domain: Domain, method: string, path: string, body?: unknown): Promise<{ status: number; body: unknown }> {
    const keys = langfuseDomainKeys(domain, env)
    if (!keys) throw new SkillRegistryError(503, `the ${domain} domain has no registry keys on this host`)
    let res: Response
    try {
      res = await doFetch(`${keys.baseUrl}${path}`, {
        method,
        headers: {
          authorization: `Basic ${Buffer.from(`${keys.publicKey}:${keys.secretKey}`).toString("base64")}`,
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      } as RequestInit)
    } catch (err) {
      throw new SkillRegistryError(503, `the skill registry did not answer: ${err instanceof Error ? err.message : String(err)}`)
    }
    const text = await res.text()
    let parsed: unknown = null
    try { parsed = text ? JSON.parse(text) : null } catch { parsed = null }
    return { status: res.status, body: parsed }
  }

  function refused(status: number, body: unknown, what: string): SkillRegistryError {
    const said = rec(body).message
    // The project's calls are shared by everyone the factory serves, so its limit is no caller's own.
    if (status === 429) {
      const wait = rec(rec(body).details).retryAfterSeconds
      return new SkillRegistryError(503, `${what} was refused: the registry takes no more calls for now${typeof wait === "number" ? `, ask again in ${wait} seconds` : ""}`)
    }
    // A key the registry refuses is this host's trouble, never the caller's sign-in.
    const answered = status === 401 || status === 403 || status >= 500 ? 502 : status
    return new SkillRegistryError(answered, `${what} answered ${status}${typeof said === "string" ? `: ${said.slice(0, 300)}` : ""}`)
  }

  const at = (name: string) => `/api/public/skills/${encodeURIComponent(name)}`

  return {
    domains: () => DOMAINS.filter((d) => langfuseDomainKeys(d, env) !== null),

    async list(domain) {
      const out: RegistrySkill[] = []
      for (let page = 1; ; page++) {
        const { status, body } = await call(domain, "GET", `/api/public/skills?limit=100&page=${page}`)
        if (status >= 400) throw refused(status, body, "listing the skills")
        const data = rec(body).data
        if (!Array.isArray(data)) throw new SkillRegistryError(502, "the skill registry gave no list")
        for (const s of data.map(rec)) {
          if (typeof s.name !== "string" || typeof s.latestVersion !== "number") continue
          out.push({ name: s.name, description: typeof s.description === "string" ? s.description : "", tags: texts(s.tags), latestVersion: s.latestVersion, productionVersion: typeof s.productionVersion === "number" ? s.productionVersion : null })
        }
        const meta = rec(rec(body).meta)
        const more = typeof meta.hasNextPage === "boolean" ? meta.hasNextPage : typeof meta.totalPages === "number" && page < meta.totalPages
        if (!more || data.length === 0) return out
      }
    },

    async get(domain, name, selector) {
      const query = "version" in selector ? `version=${selector.version}` : `label=${encodeURIComponent(selector.label)}`
      const { status, body } = await call(domain, "GET", `${at(name)}?${query}&includeContent=true`)
      if (status === 404) return null
      if (status >= 400) throw refused(status, body, `reading the skill ${name}`)
      const v = rec(body)
      if (typeof v.version !== "number" || !Array.isArray(v.files)) throw new SkillRegistryError(502, `the skill registry gave ${name} without a version or its files`)
      const manifest = v.files.map(rec)
      // A file whose content was not included is asked for by its hash, fifty at a time.
      const missing = [...new Set(manifest.filter((f) => typeof f.content !== "string").map((f) => String(f.sha256Hash)))]
      const fetched = new Map<string, string>()
      for (let i = 0; i < missing.length; i += SKILL_LIMITS.hashesPerRequest) {
        const hashes = encodeURIComponent(missing.slice(i, i + SKILL_LIMITS.hashesPerRequest).join(","))
        const more = await call(domain, "GET", `/api/public/skills/files/content?sha256Hashes=${hashes}`)
        if (more.status >= 400) throw refused(more.status, more.body, `reading the files of ${name}`)
        const data = rec(more.body).data
        for (const item of Array.isArray(data) ? data.map(rec) : []) if (typeof item.content === "string") fetched.set(String(item.sha256Hash), item.content)
      }
      const files: SkillFile[] = manifest.map((f) => {
        const path = String(f.path)
        const content = typeof f.content === "string" ? f.content : fetched.get(String(f.sha256Hash))
        if (content === undefined) throw new SkillRegistryError(502, `the skill registry gave no content for ${path} of ${name}`)
        if (providerFileHash(content) !== f.sha256Hash) throw new SkillRegistryError(502, `${path} of ${name} does not match its hash in the registry's manifest`)
        return { path, content }
      })
      const version: RegistrySkillVersion = {
        name: typeof v.name === "string" ? v.name : name,
        description: typeof v.description === "string" ? v.description : "",
        version: v.version,
        labels: texts(v.labels),
        tags: texts(v.tags),
        ...(typeof v.commitMessage === "string" ? { commitMessage: v.commitMessage } : {}),
        ...(typeof v.createdAt === "string" ? { createdAt: v.createdAt } : {}),
        files,
      }
      return version
    },

    async create(domain, files, commitMessage) {
      const { status, body } = await call(domain, "POST", "/api/public/skills", { files: files.map((f) => ({ path: f.path, content: f.content })), commitMessage })
      const made = rec(body)
      if (status >= 400) throw refused(status, body, "publishing the skill")
      if (typeof made.name !== "string" || typeof made.version !== "number") throw new SkillRegistryError(502, "the skill registry did not say which version it made")
      return { name: made.name, version: made.version }
    },

    async setLabels(domain, name, version, labels) {
      const { status, body } = await call(domain, "PATCH", `${at(name)}/versions/${version}`, { labels: labels.filter((l) => l !== "latest") })
      if (status >= 400) throw refused(status, body, `labelling ${name} v${version}`)
    },

    async setTags(domain, name, tags) {
      const { status, body } = await call(domain, "PATCH", at(name), { tags: [...tags] })
      if (status >= 400) throw refused(status, body, `tagging ${name}`)
    },
  }
}
