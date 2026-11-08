/**
 * The artefact schemes — addresses for what an episode holds beside its text
 * (jgwill/Miadi#769, A2/A3 tail; grounding:
 * foundations/resource-addressing-and-terminal-hypermedia/):
 *
 *   miadi-notebook:<uuid>                          a Deep Diver notebook
 *   miadi-prototype:<slug>                         a prototype made from an episode
 *   miadi-pde:<uuid>                               a decomposition an episode holds (jgwill/Miadi#778)
 *   miadi-review:<uuid>                            a Miadi review, held by the episodes that use it (jgwill/Miadi#713)
 *   miadi-tracing:<domain>/<resource>/<id>[@<v>]   a trace, prompt, session, dataset or score config
 *   miadi-trace:<domain>/<id>                      alias of miadi-tracing:<domain>/trace/<id>
 *   miadi-prompt:<domain>/<name>[@<v>]             alias of miadi-tracing:<domain>/prompt/<name>[@<v>]
 *
 * An address carries an identity and never a location: no Google URL for a
 * notebook, no provider project id for a trace, no editing URL for a
 * prototype. A door resolves it (`/api/chronicle/resolve`, `/api/chronicle/open`),
 * and the wheel node behind it (`notebook:<uuid>`, `prototype:<slug>`,
 * `tracing:<key>`) holds what the door answers. The grammar follows
 * foundation-dsl: `//` accepted on input, `mc.*` options folded, control
 * characters refused because a reference is printed into terminals.
 */

import {
  isPrototypeSlug,
  isReviewId,
  parseNotebookRef,
  pdeUuidOf,
  parseTracingRef,
  tracingReference,
  type TracingRef,
  tracingNodeId,
} from "@miadi/episodic-memory-schema"
import { OPTION_PREFIX } from "./chronicle-dsl.js"

export const MIADI_NOTEBOOK_SCHEME = "miadi-notebook:"
export const MIADI_PROTOTYPE_SCHEME = "miadi-prototype:"
export const MIADI_PDE_SCHEME = "miadi-pde:"
export const MIADI_REVIEW_SCHEME = "miadi-review:"
export const MIADI_TRACING_SCHEME = "miadi-tracing:"
/** Input aliases, rewritten to the tracing scheme on parse. */
export const MIADI_TRACE_ALIAS = "miadi-trace:"
export const MIADI_PROMPT_ALIAS = "miadi-prompt:"

export type ArtefactKind = "notebook" | "prototype" | "tracing" | "pde" | "review"

export interface ParsedArtefactUri {
  /** The full original URI, exactly as given. */
  uri: string
  /** The canonical spelling: the tracing scheme for the aliases, options and fragment preserved. */
  canonical: string
  kind: ArtefactKind
  /** The identity: a notebook uuid, a prototype slug, a PDE or review uuid, or `<domain>/<resource>/<id>`. */
  id: string
  /** For a tracing address, its parts. */
  tracing?: TracingRef
  /** Query params minus the mc.* rendering options. */
  query: Record<string, string>
  /** mc.* rendering options, prefix stripped (show, label, …). */
  options: Record<string, string>
  fragment?: string
}

// [1]=scheme word [2]=path [3]=query [4]=fragment
const ARTEFACT_URI_RE = /^miadi-(notebook|prototype|pde|review|tracing|trace|prompt):(?:\/\/)?([^?#\s\u0000-\u001f\u007f-\u009f]{1,400})\/?(?:\?([^#\u0000-\u001f\u007f-\u009f]*))?(?:#([^\u0000-\u001f\u007f-\u009f]*))?$/i

export function isArtefactUri(href: string | undefined): boolean {
  return typeof href === "string" && /^miadi-(?:notebook|prototype|pde|review|tracing|trace|prompt):/i.test(href.trim())
}

function safeDecode(s: string): string {
  try {
    return decodeURIComponent(s)
  } catch {
    return s
  }
}

/** The canonical address of an artefact without options. */
export function canonicalArtefactRef(kind: ArtefactKind, id: string): string {
  return `${kind === "notebook" ? MIADI_NOTEBOOK_SCHEME : kind === "prototype" ? MIADI_PROTOTYPE_SCHEME : kind === "pde" ? MIADI_PDE_SCHEME : kind === "review" ? MIADI_REVIEW_SCHEME : MIADI_TRACING_SCHEME}${id}`
}

export function parseArtefactUri(uri: string): ParsedArtefactUri | null {
  const trimmed = uri.trim()
  const m = ARTEFACT_URI_RE.exec(trimmed)
  if (!m || !m[1] || !m[2]) return null
  const scheme = m[1].toLowerCase()
  const path = m[2]
  let kind: ArtefactKind
  let id: string
  let tracing: TracingRef | undefined
  if (scheme === "notebook") {
    const ref = parseNotebookRef(path)
    if (!ref) return null
    kind = "notebook"
    id = ref.id
  } else if (scheme === "prototype") {
    if (!isPrototypeSlug(path) || path.includes("..")) return null
    kind = "prototype"
    id = path
  } else if (scheme === "pde") {
    const uuid = pdeUuidOf(path)
    if (!uuid) return null
    kind = "pde"
    id = uuid
  } else if (scheme === "review") {
    // The full uuid only: a short prefix names no review without asking the service.
    if (!isReviewId(path)) return null
    kind = "review"
    id = path.toLowerCase()
  } else {
    // tracing, or an alias that names the resource by its scheme word
    const key = scheme === "trace" ? path.replace(/^([a-z]+)\//, "$1/trace/") : scheme === "prompt" ? path.replace(/^([a-z]+)\//, "$1/prompt/") : path
    const ref = parseTracingRef(key)
    if (!ref) return null
    kind = "tracing"
    tracing = ref
    id = tracingReference(ref.domain, ref.resource, ref.id, ref.version).slice(MIADI_TRACING_SCHEME.length)
  }

  const query: Record<string, string> = {}
  const options: Record<string, string> = {}
  for (const pair of (m[3] ?? "").split("&")) {
    if (!pair) continue
    const eq = pair.indexOf("=")
    const key = safeDecode(eq === -1 ? pair : pair.slice(0, eq))
    const value = eq === -1 ? "" : safeDecode(pair.slice(eq + 1))
    if (key.startsWith(OPTION_PREFIX)) options[key.slice(OPTION_PREFIX.length)] = value
    else query[key] = value
  }
  const fragment = m[4] || undefined
  const params = [
    ...Object.entries(query).map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
    ...Object.entries(options).map(([k, v]) => `${OPTION_PREFIX}${encodeURIComponent(k)}=${encodeURIComponent(v)}`),
  ]
  const canonical = canonicalArtefactRef(kind, id) + (params.length > 0 ? `?${params.join("&")}` : "") + (fragment ? `#${fragment}` : "")
  return { uri: trimmed, canonical, kind, id, ...(tracing ? { tracing } : {}), query, options, ...(fragment ? { fragment } : {}) }
}

/**
 * Where a chip points: the host's open door with the canonical address, so
 * the reader's browser never carries a Google URL, a provider page or a
 * project id; the door redirects to what the reader may see.
 */
export function artefactOpenRoute(parsed: Pick<ParsedArtefactUri, "kind" | "id">): string {
  return `/api/chronicle/open?uri=${encodeURIComponent(canonicalArtefactRef(parsed.kind, parsed.id))}`
}

/** The wheel node id an artefact address names. A tracing node is keyed without the prompt version the address may pin. */
export function artefactNodeId(parsed: Pick<ParsedArtefactUri, "kind" | "id" | "tracing">): string {
  if (parsed.kind === "tracing" && parsed.tracing) return tracingNodeId(parsed.tracing.domain, parsed.tracing.resource, parsed.tracing.id)
  return `${parsed.kind}:${parsed.id}`
}

/** Every artefact address in a text, as written, in order of first appearance. */
export function extractArtefactUris(text: string): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  const re = /(?<![\w/?=&%.~+:@#!-])miadi-(?:notebook|prototype|pde|review|tracing|trace|prompt):(?:\/\/)?[A-Za-z0-9._~:/?=&%#+@-]{1,512}/gi
  // Code is not a reference: fences and spans are blanked before the scan.
  const prose = text.replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ")
  for (const m of prose.matchAll(re)) {
    const raw = m[0].replace(/[.,;:)\]]+$/, "")
    if (!seen.has(raw) && parseArtefactUri(raw)) {
      seen.add(raw)
      out.push(raw)
    }
  }
  return out
}
