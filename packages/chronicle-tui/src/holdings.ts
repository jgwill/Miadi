/**
 * What an episode holds beside its text, and the addresses that name it
 * (jgwill/Miadi#769): Deep Diver notebooks (`miadi-notebook:`), prototypes
 * (`miadi-prototype:`), traces and prompts (`miadi-tracing:`, with the
 * `miadi-trace:` and `miadi-prompt:` aliases), RISE specifications
 * (`rise://`), and screenwalks.
 *
 * An address carries an identity, never a location. The app's open door
 * (`/api/chronicle/open?uri=…`) redirects each one to what the reader may
 * see, so that is the door the browser offers, on every front it knows; a RISE
 * specification also opens on GitHub. The lists come from the episode's own
 * routes (`GET /api/chronicle/episodes/{ref}/notebooks|prototypes|tracing|
 * rispecs|screenwalks`), which are public.
 */

import { readWebBases, type Destination } from "@miadi/inquiry-weave"
import { canonicalArtefactRef, canonicalRiseRef, parseArtefactUri, parseRiseUri, riseGithubUrl } from "@miadi/inquiry-weave/references"
import type { MiadiApi } from "./api.js"
import { cleanLine } from "./text.js"

export type HoldingKind = "notebook" | "prototype" | "tracing" | "rispec" | "screenwalk"

/** The four reference kinds a file can carry for what an episode holds. */
export const ARTEFACT_REF_KINDS: ReadonlySet<string> = new Set(["notebook", "prototype", "tracing", "rise"])

export const HOLDING_MARK: Record<HoldingKind, string> = { notebook: "▤", prototype: "▣", tracing: "≋", rispec: "⌘", screenwalk: "▶" }

const shortId = (id: string) => (id.length > 22 ? `${id.slice(0, 20)}…` : id)

/** The words a chip shows for one of the four addresses, or null when `uri` is none of them. */
export function artefactChip(kind: string, uri: string, label?: string): string | null {
  if (kind === "rise") {
    const rise = parseRiseUri(uri)
    return `${HOLDING_MARK.rispec} ${label ?? (rise ? `${rise.repo}/${rise.path}` : uri)}`
  }
  if (kind !== "notebook" && kind !== "prototype" && kind !== "tracing") return null
  const parsed = parseArtefactUri(uri)
  const id = parsed?.id ?? uri.replace(/^miadi-[a-z]+:(\/\/)?/i, "")
  // A trace or prompt goes by its resource and its name, which is what a reader recognizes.
  const tracing = parsed?.tracing
  const words =
    kind === "notebook"
      ? `notebook ${shortId(id)}`
      : kind === "prototype"
        ? id
        : tracing
          ? `${tracing.resource} ${tracing.id.length > 48 ? `${tracing.id.slice(0, 46)}…` : tracing.id}${tracing.version !== undefined ? `@${tracing.version}` : ""}`
          : shortId(id)
  return `${HOLDING_MARK[kind]} ${label ?? words}`
}

const BASE_LABEL = { local: "local", internal: "tailnet", public: "public" } as const

/** The open door on every front this browser knows, for an address the app resolves. */
function openDoors(word: string, canonical: string): Destination[] {
  const bases = readWebBases()
  const doors: Destination[] = []
  for (const base of ["local", "internal", "public"] as const) {
    const url = bases[base]
    if (url) doors.push({ kind: "room", base, label: `${word}·${BASE_LABEL[base]}`, url: `${url.replace(/\/$/, "")}/api/chronicle/open?uri=${encodeURIComponent(canonical)}` })
  }
  return doors
}

/** Where one of the four addresses opens: the app's open door, and GitHub for a RISE specification. */
export function artefactDoors(uri: string): { title: string; doors: Destination[]; note?: string } {
  const artefact = parseArtefactUri(uri)
  if (artefact) {
    return {
      title: artefact.canonical,
      doors: openDoors(artefact.kind, canonicalArtefactRef(artefact.kind, artefact.id)),
      note: "The app's open door shows what this reader may see of it.",
    }
  }
  const rise = parseRiseUri(uri)
  if (rise) {
    const github = riseGithubUrl(rise)
    return {
      title: rise.canonical,
      doors: [...openDoors("rise", canonicalRiseRef(rise.owner, rise.repo, rise.path, rise.commit)), ...(github ? [{ kind: "readme" as const, label: "rise·github", url: github }] : [])],
    }
  }
  return { title: cleanLine(uri), doors: [] }
}

export interface Holding {
  kind: HoldingKind
  /** The address it goes by, as the episode records it. */
  ref: string
  title: string
  /** What else is worth a line: the relation, who made it, how many sources or files. */
  detail?: string
  /** Doors of its own: a screenwalk's video. */
  extra?: Destination[]
  /** A file in the vessel it is read from: a screenwalk's record. */
  file?: string
}

export interface Holdings {
  items: Holding[]
  /** Kinds whose route did not answer, with why. */
  errors: string[]
}

type Json = Record<string, unknown>
const str = (value: unknown) => (typeof value === "string" ? value : undefined)

/** Everything an episode holds, from its five routes, notebooks first. A route that fails is named, not fatal. */
export async function loadHoldings(api: MiadiApi, episode: string): Promise<Holdings> {
  const path = (route: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/${route}`
  const routes = ["notebooks", "prototypes", "tracing", "rispecs", "screenwalks"] as const
  const answers = await Promise.allSettled(routes.map((route) => api.get<Json>(path(route))))
  const items: Holding[] = []
  const errors: string[] = []
  answers.forEach((answer, index) => {
    const route = routes[index]!
    if (answer.status === "rejected") return void errors.push(`${route}: ${cleanLine((answer.reason as Error).message)}`)
    const list = (answer.value[route] as Json[] | undefined) ?? []
    for (const item of list) {
      if (route === "notebooks") {
        const id = str(item.id) ?? ""
        const sources = Array.isArray(item.sources) ? item.sources.length : 0
        const files = Array.isArray(item.files) ? item.files.length : 0
        items.push({
          kind: "notebook",
          ref: canonicalArtefactRef("notebook", id),
          title: cleanLine(str(item.title) ?? `notebook ${id}`),
          detail: [str(item.relation), str(item.made_by), sources ? `${sources} source${sources === 1 ? "" : "s"}` : "", files ? `${files} file${files === 1 ? "" : "s"}` : ""]
            .filter(Boolean)
            .map((part) => cleanLine(String(part)))
            .join(" · "),
        })
      } else if (route === "prototypes") {
        const slug = str(item.slug) ?? str(item.prototype) ?? str(item.id) ?? ""
        items.push({ kind: "prototype", ref: canonicalArtefactRef("prototype", slug), title: cleanLine(str(item.title) ?? slug), detail: cleanLine(str(item.relation) ?? "") || undefined })
      } else if (route === "tracing") {
        const [domain, resource, id] = [str(item.domain), str(item.resource), str(item.id)]
        if (!domain || !resource || !id) continue
        const version = typeof item.version === "number" || typeof item.version === "string" ? `@${item.version}` : ""
        items.push({
          kind: "tracing",
          ref: `miadi-tracing:${domain}/${resource}/${id}${version}`,
          title: cleanLine(`${resource} ${id}${version}`),
          detail: [domain, str(item.label), str(item.relation)].filter(Boolean).map((part) => cleanLine(String(part))).join(" · "),
        })
      } else if (route === "rispecs") {
        const ref = str(item.ref) ?? ""
        items.push({ kind: "rispec", ref, title: cleanLine(str(item.title) ?? ref), detail: [str(item.relation), str(item.commit)].filter(Boolean).map((part) => cleanLine(String(part))).join(" · ") || undefined })
      } else {
        const record = (item.record as Json | undefined) ?? {}
        const video = (record.video as Json | undefined) ?? {}
        const extra: Destination[] = []
        const videoUrl = str(video.url)
        if (videoUrl) extra.push({ kind: "room", label: "screenwalk·video", url: videoUrl })
        items.push({
          kind: "screenwalk",
          ref: str(record.reference) ?? `miadi-screenwalk:${str(record.screenwalk) ?? ""}`,
          title: cleanLine(str(video.title) ?? str(record.screenwalk) ?? "screenwalk"),
          detail: [str(record.state), item.early ? "early" : ""].filter(Boolean).map((part) => cleanLine(String(part))).join(" · ") || undefined,
          extra,
          ...(str(item.relativePath) ? { file: str(item.relativePath) } : {}),
        })
      }
    }
  })
  return { items, errors }
}

/** How many of each kind, for a line: "1 notebook · 4 screenwalks". */
export function holdingsSummary(items: readonly Holding[]): string {
  const words: Record<HoldingKind, [string, string]> = {
    notebook: ["notebook", "notebooks"],
    prototype: ["prototype", "prototypes"],
    tracing: ["trace or prompt", "traces and prompts"],
    rispec: ["RISE spec", "RISE specs"],
    screenwalk: ["screenwalk", "screenwalks"],
  }
  return (Object.keys(words) as HoldingKind[])
    .map((kind) => {
      const count = items.filter((item) => item.kind === kind).length
      return count ? `${count} ${words[kind][count === 1 ? 0 : 1]}` : ""
    })
    .filter(Boolean)
    .join(" · ")
}
