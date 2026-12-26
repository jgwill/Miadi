/**
 * One reference layer for every markdown surface that renders chronicle text:
 * articles (app/articles/[slug]/page.tsx) and the episode room's scripts and
 * chapters (app/chronicle/[episode]/page.tsx). Contract:
 * rispecs/miadi-chronicle-dsl/SPEC.md §2–3, §7 and §9 (jgwill/Miadi#680).
 *
 * Foundations (SPEC §10, jgwill/Miadi#713): `miadi-foundation:<slug>` opens
 * the packet's page under /foundations; `miadi-chronicle:<ep>/foundations`
 * lists what an episode holds, and `<ep>/foundations/<topic>` names a packet
 * it wrote itself. Chips and cards are drawn by @miadi/reference-ui, the
 * package other hosts render with; this file keeps what only the app can do,
 * reading the catalog and the wheel as the person viewing the page.
 *
 * Server-only. prepareReferences reads every text once, loads what the
 * references name, and returns what a renderer needs:
 *   - transform: the `{{ … }}` directive pre-pass (dsl.ts)
 *   - urlTransform: react-markdown's default strips unknown schemes, which
 *     would blank every href, so the three schemes are let through
 *   - a: the link override, resolving each href synchronously from what was
 *     loaded, so every link form (inline, autolink, reference-style) renders
 *
 * Ceremonies and circles are read as the person viewing the page: the
 * identity cookie, then lib/ceremony-access.ts, the same rule as
 * GET /api/ceremony/<id>. A reader the circle does not admit, and a reader
 * who is not signed in, get the hidden chip; nothing the record says reaches
 * the page. Never read the wheel here with the server's own access and
 * render the result: that would publish a private circle's intention to
 * anyone holding the link. Both pages are force-dynamic, so one reader's
 * render is never served to another.
 */

import { cookies } from "next/headers"
import Link from "next/link"
import { defaultUrlTransform, type Components } from "react-markdown"
import {
  artefactReferenceView,
  capabilityArtefactAddress,
  featureArtefactAddress,
  universeArtefactAddress,
  tmuxArtefactAddress,
  personArtefactAddress,
  episodeFoundationView,
  episodeReferenceView,
  foundationReferenceView,
  type ArtefactInfo,
  type ReferenceView,
} from "@miadi/reference-ui"
import { artefactInfoOf, riseInfoOf } from "./artefactRef"
import { capabilityInfoOf } from "@/lib/capability-info"
import { featureInfoOf } from "@/lib/feature-info"
import { chronicleTarget, universeInfoOf } from "@/lib/universes"
import { tmuxInfoOf } from "@/lib/tmux-info"
import { shownAccounts } from "@/lib/cockpit-accounts"
import { listingSourcesFor } from "@/lib/cockpit-viewer"
import { personInfoOf } from "@/lib/person-info"
import { Reference, type LinkLike } from "@miadi/reference-ui/react"
import { foundationInfoOf } from "@/lib/foundations"
import { closingOf, episodeOf } from "@medicine-wheel/client"
import { circleFromNode, circlesOf, type Circle } from "@medicine-wheel/community-identity"
import { IDENTITY_COOKIE, identityFromToken, may, type Identity } from "@/lib/identity"
import { tierOfIdentity } from "@/lib/api-access"
import { ceremonyReader } from "@/lib/ceremony-access"
import { wheel } from "@/lib/wheel"
import { ChronicleInventory } from "@/app/articles/components/ChronicleInventory"
import { ChronicleDiagram } from "@/app/articles/components/ChronicleDiagram"
import { WheelList, WheelRef } from "@/app/articles/components/WheelRef"
import { getVisibleManifest } from "@/lib/chronicle-audience"
import { enrichManifest } from "./inference"
import {
  canonicalWheelRef,
  canonicalRiseRef,
  extractArtefactUris,
  extractCapabilityUris,
  extractFeatureUris,
  extractUniverseUris,
  extractTmuxUris,
  extractPersonUris,
  extractChronicleUris,
  extractRiseUris,
  extractWheelRefs,
  isArtefactUri,
  isCapabilityUri,
  isFeatureUri,
  isUniverseUri,
  isTmuxUri,
  isPersonUri,
  isFoundationUri,
  isRiseUri,
  parseArtefactUri,
  parseCapabilityUri,
  parseFeatureUri,
  parseUniverseUri,
  parseTmuxUri,
  parsePersonUri,
  parseRiseUri,
  isMiadiChronicleUri,
  isWheelRefUri,
  parseFoundationUri,
  parseMiadiChronicleUri,
  parseWheelRefUri,
  transformDirectives,
  type ParsedChronicleUri,
  type ParsedWheelRef,
} from "./dsl"
import { episodeHeldFoundations, episodeOwnFoundation, type EpisodeOwnFoundation } from "./episodeFoundations"
import { resolveChronicleRef } from "./resolveRef"
import { isInventoryRef, inventoryEpisodeSegments } from "./inventoryRef"
import { loadEpisodeInventory, type EpisodeInventory } from "./inventory"
import { isExplicitDiagramRef, isDiagramCandidate, diagramEpisodeSegments, diagramName } from "./diagramRef"
import { loadEpisodeDiagram, episodeDiagramExists, type EpisodeDiagram } from "./diagram"
import { wheelListKind, wheelListEpisodeSegments, type WheelListKind } from "./wheelListRef"
import { ceremonyViewOf, circleViewOf, hiddenView, matchCeremonyId, wheelRoute, type WheelRefView } from "./wheelRefView"
import type { ChronicleEntryView } from "./types"

export interface ReferenceOptions {
  /** The episode a room renders: a circle card's "Open a ceremony here" binds to it. */
  episodePath?: string
  /** Open http(s) links in a new tab, as MarkdownDocument's own default does. */
  externalLinksInNewTab?: boolean
}

export interface PreparedReferences {
  transform(markdown: string): string
  urlTransform(url: string): string
  a: NonNullable<Components["a"]>
}

/** True when a text holds anything this layer renders. */
export function hasReferences(markdown: string): boolean {
  return /miadi-(?:chronicle|ceremony|circle|foundation|notebook|prototype|tracing|trace|prompt|capability|feature|universe|tmux|person):|\brise:(?:\/\/)?[A-Za-z0-9]|\{\{[ \t]*(?:ceremony|circle|foundation):/i.test(markdown)
}

export function referenceUrlTransform(url: string): string {
  return isMiadiChronicleUri(url) || isWheelRefUri(url) || isFoundationUri(url) || isArtefactUri(url) || isRiseUri(url) || isCapabilityUri(url) || isFeatureUri(url) || isUniverseUri(url) || isTmuxUri(url) || isPersonUri(url) ? url : defaultUrlTransform(url)
}

/** The person viewing the page, from the identity cookie. Null when signed out or unresolvable. */
async function viewerIdentity(): Promise<Identity | null> {
  try {
    const raw = (await cookies()).get(IDENTITY_COOKIE)?.value
    if (!raw) return null
    let token = raw
    try {
      token = decodeURIComponent(raw)
    } catch {
      // Already decoded, or not encoded at all.
    }
    return await identityFromToken(token)
  } catch {
    return null
  }
}

const listKey = (episode: string, kind: WheelListKind) => `${episode}//${kind}`

// Next's Link keeps client navigation inside the app; the package takes any link element.
const AppLink = Link as unknown as LinkLike

/** `<ep>/foundations` and `<ep>/foundations/<topic>` resolve their EPISODE. A
 *  diagram asked for by name or by `mc.show=diagram` stays a diagram (#713 review F4). */
const isEpisodeFoundations = (parsed: ParsedChronicleUri) => parsed.artifact === "foundations" && !isExplicitDiagramRef(parsed)

export async function prepareReferences(texts: string[], options: ReferenceOptions = {}): Promise<PreparedReferences> {
  const joined = texts.map(transformDirectives).join("\n\n")

  let entries: ChronicleEntryView[] = []
  if (/miadi-(?:chronicle|universe|notebook|prototype|tracing|trace|prompt):|\brise:(?:\/\/)?[A-Za-z0-9]/i.test(joined)) {
    try {
      // The catalog this reader may see: a community episode is never named,
      // titled or opened to a visitor through a reference (jgwill/Miadi#712,
      // #713 review F1).
      entries = enrichManifest(await getVisibleManifest())
    } catch {
      // Missing/unreadable chronicle root (a host without the vessel): an
      // empty catalog degrades every reference to an unresolved chip.
    }
  }

  // Inventory, diagram and list references need async loading; the `a`
  // override is synchronous, so everything is gathered here, keyed by the
  // EPISODE each URI resolves to. References the text-level scan misses
  // degrade to a chip, never an error.
  const resolveWith = (segments: (p: ParsedChronicleUri) => string[]) => (parsed: ParsedChronicleUri) =>
    resolveChronicleRef({ ...parsed, segments: segments(parsed) }, entries)
  const resolveForInventory = resolveWith(inventoryEpisodeSegments)
  const resolveForDiagram = resolveWith(diagramEpisodeSegments)
  const resolveForList = resolveWith(wheelListEpisodeSegments)
  // A bare `<episode>/<name>` is a diagram when its tail is NOT an episode but
  // the episode before it holds diagrams/<name>.smdf.json — existence decides,
  // nothing is guessed (SPEC §7, the bare-form fallback).
  const detectDiagram = (parsed: ParsedChronicleUri): boolean => {
    if (isInventoryRef(parsed) || wheelListKind(parsed)) return false
    if (isExplicitDiagramRef(parsed)) return true
    if (!isDiagramCandidate(parsed)) return false
    if (resolveChronicleRef(parsed, entries).target.resolved) return false
    const episode = resolveForDiagram(parsed).target
    return !!(episode.resolved && episode.name && episodeDiagramExists(episode.name, diagramName(parsed)))
  }
  const diagramKeyFor = (parsed: ParsedChronicleUri): string | null => {
    if (isInventoryRef(parsed) || wheelListKind(parsed)) return null
    if (!isExplicitDiagramRef(parsed) && !isDiagramCandidate(parsed)) return null
    if (!isExplicitDiagramRef(parsed) && resolveChronicleRef(parsed, entries).target.resolved) return null
    const ep = resolveForDiagram(parsed).target
    return ep.resolved && ep.name ? `${ep.name}//${diagramName(parsed)}` : null
  }

  const inventories = new Map<string, EpisodeInventory>()
  const diagrams = new Map<string, EpisodeDiagram>()
  const listRequests = new Map<string, { episode: string; kind: WheelListKind }>()
  const ownFoundations = new Map<string, EpisodeOwnFoundation>()
  const heldFoundations = new Map<string, ReferenceView[]>()
  const resolveForFoundations = (parsed: ParsedChronicleUri) =>
    resolveChronicleRef({ ...parsed, segments: parsed.episodeSegments }, entries)
  for (const uri of extractChronicleUris(joined)) {
    const parsed = parseMiadiChronicleUri(uri)
    if (!parsed) continue
    if (isEpisodeFoundations(parsed)) {
      const target = resolveForFoundations(parsed).target
      if (!target.resolved || !target.name) continue
      if (parsed.artifactName) {
        ownFoundations.set(`${target.name}//${parsed.artifactName}`, episodeOwnFoundation(target.name, parsed.artifactName))
      } else if (!heldFoundations.has(target.name)) {
        const episodeResolution = resolveForFoundations(parsed)
        const held = await episodeHeldFoundations(target.name)
        heldFoundations.set(
          target.name,
          held.map((f) =>
            f.source === "episode"
              ? episodeFoundationView(
                  { ...parsed, uri: `miadi-chronicle:${target.number ?? target.name}/foundations/${f.slug}`, artifactName: f.slug, options: {} },
                  episodeResolution,
                  episodeOwnFoundation(target.name!, f.slug),
                )
              : foundationReferenceView(
                  { uri: `miadi-foundation:${f.slug}`, canonical: `miadi-foundation:${f.slug}`, slug: f.slug, query: {}, options: {} },
                  foundationInfoOf({ slug: f.slug }),
                ),
          ),
        )
      }
      continue
    }
    const listKind = wheelListKind(parsed)
    if (listKind) {
      const target = resolveForList(parsed).target
      if (target.resolved && target.name) listRequests.set(listKey(target.name, listKind), { episode: target.name, kind: listKind })
    } else if (isInventoryRef(parsed)) {
      const target = resolveForInventory(parsed).target
      if (target.resolved && target.name && !inventories.has(target.name)) {
        inventories.set(target.name, await loadEpisodeInventory(target.name))
      }
    } else if (detectDiagram(parsed)) {
      const target = resolveForDiagram(parsed).target
      // Keyed by episode+name, NOT the raw URI: the directive form folds
      // mc.* options into the rendered href, so the override sees a
      // different uri string than the pre-transform scan did.
      if (target.resolved && target.name) {
        const key = `${target.name}//${diagramName(parsed)}`
        if (!diagrams.has(key)) diagrams.set(key, loadEpisodeDiagram(target.name, diagramName(parsed)))
      }
    }
  }

  // Artefacts and specs (jgwill/Miadi#769): what the viewer may know about
  // each, keyed by its canonical address; the chip's href is the open door.
  const visibleNames = new Set(entries.map((e) => e.name))
  const artefactInfos = new Map<string, ArtefactInfo>()
  const lookups: Array<Promise<void>> = []
  const artefactUris = extractArtefactUris(joined)
  // A decomposition's title is for signed-in readers (jgwill/Miadi#778); ask who reads only when one is cited.
  const pdeReaderSignedIn = artefactUris.some((uri) => parseArtefactUri(uri)?.kind === "pde") ? (await viewerIdentity()) !== null : false
  for (const uri of artefactUris) {
    const parsed = parseArtefactUri(uri)
    if (!parsed || artefactInfos.has(parsed.canonical)) continue
    artefactInfos.set(parsed.canonical, { kind: parsed.kind, id: parsed.id, exists: false })
    lookups.push(artefactInfoOf(parsed, visibleNames, { signedIn: pdeReaderSignedIn }).then((info) => void artefactInfos.set(parsed.canonical, info)))
  }
  for (const uri of extractRiseUris(joined)) {
    const parsed = parseRiseUri(uri)
    if (!parsed || artefactInfos.has(parsed.canonical)) continue
    artefactInfos.set(parsed.canonical, { kind: "rise", id: `${parsed.owner}/${parsed.repo}/${parsed.path}`, exists: false })
    lookups.push(riseInfoOf(parsed, visibleNames).then((info) => void artefactInfos.set(parsed.canonical, info)))
  }
  // Capabilities (Episode 568): the registry's row, its statement only for a signed-in reader.
  const capabilityUris = extractCapabilityUris(joined)
  // A statement and a version are the registry's read tier, as on /api/repositories/capability and the resolve door.
  const capabilityViewer = capabilityUris.length > 0 ? await viewerIdentity() : null
  const capabilityDetail = capabilityViewer ? (await tierOfIdentity(capabilityViewer)) !== null : false
  for (const uri of capabilityUris) {
    const parsed = parseCapabilityUri(uri)
    if (!parsed || artefactInfos.has(parsed.canonical)) continue
    artefactInfos.set(parsed.canonical, capabilityInfoOf(parsed, { detail: capabilityDetail }))
  }
  // Features (jgwill/medicine-wheel#195): the owner hub's row, its statement and stage at the same read tier.
  const featureUris = extractFeatureUris(joined)
  const featureViewer = featureUris.length === 0 ? null : capabilityUris.length > 0 ? capabilityViewer : await viewerIdentity()
  const featureDetail = featureViewer ? (await tierOfIdentity(featureViewer)) !== null : false
  for (const uri of featureUris) {
    const parsed = parseFeatureUri(uri)
    if (!parsed || artefactInfos.has(parsed.canonical)) continue
    artefactInfos.set(parsed.canonical, { kind: "feature", id: parsed.id, exists: false })
    lookups.push(featureInfoOf(parsed, { detail: featureDetail }).then((info) => void artefactInfos.set(parsed.canonical, info)))
  }
  // Universes (jgwill/Miadi#1264): what this reader may open there. The rest gets the same chip as an address
  // that names nothing, and an episode of the Chronicle is found among those this reader sees.
  const universeUris = extractUniverseUris(joined)
  const universeReader = { signedIn: universeUris.length > 0 && (await viewerIdentity()) !== null }
  for (const uri of universeUris) {
    const parsed = parseUniverseUri(uri)
    if (!parsed || artefactInfos.has(parsed.canonical)) continue
    artefactInfos.set(parsed.canonical, { kind: "universe", id: parsed.id, exists: false })
    lookups.push(universeInfoOf(parsed, universeReader, async (episode) => chronicleTarget(episode, entries)).then((info) => void artefactInfos.set(parsed.canonical, info)))
  }
  // Tmux sessions (jgwill/Miadi#968): a person signed in sees which ones this front's cockpit opens.
  const tmuxUris = extractTmuxUris(joined)
  // Which accounts that cockpit shows is resolved for this reader, once for the page (jgwill/Miadi#1165).
  const tmuxViewer = tmuxUris.length > 0 ? await viewerIdentity() : null
  const tmuxShown = tmuxViewer ? await shownAccounts(listingSourcesFor(tmuxViewer)) : undefined
  for (const uri of tmuxUris) {
    const parsed = parseTmuxUri(uri)
    if (parsed && !artefactInfos.has(parsed.canonical)) artefactInfos.set(parsed.canonical, tmuxInfoOf(parsed, { signedIn: tmuxViewer !== null, shown: tmuxShown }))
  }
  // People (jgwill/Miadi#1058): a person signed in sees the name and being, a visitor an unresolved chip.
  const personUris = extractPersonUris(joined)
  const personSignedIn = personUris.length > 0 ? (await viewerIdentity()) !== null : false
  for (const uri of personUris) {
    const parsed = parsePersonUri(uri)
    if (parsed && !artefactInfos.has(parsed.canonical)) {
      lookups.push(personInfoOf(parsed, { signedIn: personSignedIn }).then((info) => void artefactInfos.set(parsed.canonical, info)))
    }
  }
  // Every lookup at once: a slow wheel costs one timeout, not one per reference.
  await Promise.all(lookups)

  const wheelRefs = extractWheelRefs(joined)
  const wheelViews = new Map<string, WheelRefView>()
  const lists = new Map<string, WheelRefView[]>()
  let signedIn = false
  if (wheelRefs.length > 0 || listRequests.size > 0) {
    const viewer = await viewerIdentity()
    signedIn = viewer !== null
    if (viewer) {
      try {
        await loadWheelViews(viewer, wheelRefs, [...listRequests.values()], options, wheelViews, lists)
      } catch {
        // An unreachable wheel has not said yes: every reference stays hidden.
        wheelViews.clear()
        lists.clear()
      }
    }
  }

  const a: NonNullable<Components["a"]> = ({ node: _node, ...props }) => {
    const { href, children } = props
    if (isPersonUri(href)) {
      const parsed = parsePersonUri(href!)
      if (parsed) {
        return (
          <Reference view={artefactReferenceView(personArtefactAddress(parsed), artefactInfos.get(parsed.canonical) ?? null)} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isTmuxUri(href)) {
      const parsed = parseTmuxUri(href!)
      if (parsed) {
        return (
          <Reference view={artefactReferenceView(tmuxArtefactAddress(parsed), artefactInfos.get(parsed.canonical) ?? null)} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isUniverseUri(href)) {
      const parsed = parseUniverseUri(href!)
      if (parsed) {
        return (
          <Reference view={artefactReferenceView(universeArtefactAddress(parsed), artefactInfos.get(parsed.canonical) ?? null)} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isFeatureUri(href)) {
      const parsed = parseFeatureUri(href!)
      if (parsed) {
        return (
          <Reference view={artefactReferenceView(featureArtefactAddress(parsed), artefactInfos.get(parsed.canonical) ?? null)} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isCapabilityUri(href)) {
      const parsed = parseCapabilityUri(href!)
      if (parsed) {
        return (
          <Reference view={artefactReferenceView(capabilityArtefactAddress(parsed), artefactInfos.get(parsed.canonical) ?? null)} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isArtefactUri(href)) {
      const parsed = parseArtefactUri(href!)
      if (parsed) {
        return (
          <Reference view={artefactReferenceView(parsed, artefactInfos.get(parsed.canonical) ?? null)} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isRiseUri(href)) {
      const parsed = parseRiseUri(href!)
      if (parsed) {
        const address = { uri: parsed.uri, canonical: parsed.canonical, kind: "rise" as const, id: `${parsed.owner}/${parsed.repo}/${parsed.path}`, bare: canonicalRiseRef(parsed.owner, parsed.repo, parsed.path, parsed.commit), query: parsed.query, options: parsed.options, ...(parsed.fragment ? { fragment: parsed.fragment } : {}) }
        return (
          <Reference view={artefactReferenceView(address, artefactInfos.get(parsed.canonical) ?? null)} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isFoundationUri(href)) {
      const parsed = parseFoundationUri(href!)
      if (parsed) {
        return (
          <Reference view={foundationReferenceView(parsed, foundationInfoOf(parsed))} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (isWheelRefUri(href)) {
      const parsed = parseWheelRefUri(href!)
      if (parsed) return <WheelRef parsed={parsed} view={wheelViews.get(canonicalWheelRef(parsed.kind, parsed.id))} />
    }
    if (isMiadiChronicleUri(href)) {
      const parsed = parseMiadiChronicleUri(href!)
      if (parsed && isEpisodeFoundations(parsed)) {
        const resolution = resolveForFoundations(parsed)
        const name = resolution.target.name
        if (parsed.artifactName) {
          const own = name ? ownFoundations.get(`${name}//${parsed.artifactName}`) : undefined
          return (
            <Reference view={episodeFoundationView(parsed, resolution, own ?? { exists: false })} LinkComponent={AppLink}>
              {children}
            </Reference>
          )
        }
        const held = name ? heldFoundations.get(name) : undefined
        if (!held) {
          return <Reference view={episodeReferenceView(parsed, resolution)} LinkComponent={AppLink}>{children}</Reference>
        }
        return (
          <span className="mr-ref-list not-prose" data-miadi-uri={parsed.uri}>
            {held.length === 0 ? (
              <span className="mr-ref mr-ref--chip mr-ref--unresolved not-prose">◇ no foundations held</span>
            ) : (
              held.map((view) => <Reference key={view.uri + view.fallback} view={view} LinkComponent={AppLink} />)
            )}
          </span>
        )
      }
      if (parsed) {
        const listKind = wheelListKind(parsed)
        if (listKind) {
          const target = resolveForList(parsed).target
          const episodeLabel =
            target.number !== undefined ? `ep ${String(target.number).padStart(3, "0")}` : (target.name ?? parsed.episodePath)
          return (
            <WheelList
              uri={parsed.uri}
              kind={listKind}
              episodeLabel={episodeLabel}
              resolved={target.resolved}
              views={target.name ? (lists.get(listKey(target.name, listKind)) ?? []) : []}
              signedIn={signedIn}
            />
          )
        }
        if (isInventoryRef(parsed)) {
          const resolution = resolveForInventory(parsed)
          return (
            <ChronicleInventory
              parsed={parsed}
              resolution={resolution}
              inventory={resolution.target.name ? inventories.get(resolution.target.name) : undefined}
            />
          )
        }
        const diagramKey = diagramKeyFor(parsed)
        if (diagramKey && diagrams.has(diagramKey)) {
          return <ChronicleDiagram parsed={parsed} resolution={resolveForDiagram(parsed)} diagram={diagrams.get(diagramKey)} />
        }
        return (
          <Reference view={episodeReferenceView(parsed, resolveChronicleRef(parsed, entries))} LinkComponent={AppLink}>
            {children}
          </Reference>
        )
      }
    }
    if (options.externalLinksInNewTab && href && /^https?:\/\//.test(href)) {
      return <a {...props} target="_blank" rel="noreferrer" />
    }
    // Spread, don't rebuild: `[t](url "title")` titles and GFM footnote
    // back-ref attributes must survive the override.
    return <a {...props} />
  }

  return { transform: transformDirectives, urlTransform: referenceUrlTransform, a }
}

/**
 * Build a view for every wheel reference and list, as this reader may see it.
 * Three reads, whatever the number of references: the ceremonies, the circle
 * nodes, and the edges that seat people.
 */
async function loadWheelViews(
  viewer: Identity,
  refs: ParsedWheelRef[],
  listRequests: { episode: string; kind: WheelListKind }[],
  options: ReferenceOptions,
  views: Map<string, WheelRefView>,
  lists: Map<string, WheelRefView[]>,
): Promise<void> {
  const [ceremonyPage, circleNodes, edges] = await Promise.all([
    wheel().ceremonies.list({ limit: "all" }),
    wheel().nodes.list({ type: "circle", limit: "all" }),
    wheel().edges.list({ limit: "all" }),
  ])
  const ceremonies = ceremonyPage.items
  const byId = new Map(ceremonies.map((c) => [c.id, c]))
  const ids = ceremonies.map((c) => c.id)
  const closed = new Set(ceremonies.map(closingOf).filter((id): id is string => id !== null))
  const circles = new Map<string, Circle>(
    circleNodes.items.map(circleFromNode).filter((c): c is Circle => c !== null).map((c) => [c.id, c]),
  )
  const canRead = ceremonyReader(viewer)

  const me = viewer.person.id
  const privileged = Boolean(viewer.system) || viewer.person.role === "admin"
  const seats = new Map(circlesOf(me, edges.items).map((m) => [m.circle_id, m.role]))
  const facilitates = await may(viewer, "facilitate_ceremony")

  // The same standing as GET /api/chronicle/episodes/<ref>/wheel: a private
  // or inactive circle is named to its members and admins only.
  const circleReadable = (c: Circle) => privileged || seats.has(c.id) || c.facilitator_id === me || (c.is_public && c.active)
  // The same seat rule as POST /api/circles/<id>/ceremonies. A shared token
  // is not a person and opens no ceremony.
  const mayOpen = (c: Circle) =>
    c.active &&
    !viewer.system &&
    (viewer.person.role === "admin" || c.facilitator_id === me || seats.get(c.id) === "facilitator" || (seats.has(c.id) && facilitates))

  const circleView = (c: Circle) => {
    const episode = options.episodePath ?? c.episode_path
    const openHref = mayOpen(c)
      ? `${wheelRoute("circle", c.id)}${episode ? `?episode_path=${encodeURIComponent(episode)}` : ""}`
      : undefined
    return circleViewOf(c, { openHref })
  }
  const ceremonyView = (record: (typeof ceremonies)[number]) => {
    const episode = episodeOf(record)
    const circle = record.circle_id ? circles.get(record.circle_id) : undefined
    return ceremonyViewOf(record, {
      closed: closed.has(record.id),
      episode: episode ? { path: episode.episode_path, number: episode.episode_number } : undefined,
      circle: circle ? { id: circle.id, name: circle.name } : undefined,
    })
  }

  for (const ref of refs) {
    const key = canonicalWheelRef(ref.kind, ref.id)
    if (ref.kind === "circle") {
      const c = circles.get(ref.id)
      views.set(key, c && circleReadable(c) ? circleView(c) : hiddenView("circle", ref.id))
      continue
    }
    const match = matchCeremonyId(ref.id, ids)
    const record = match.id ? byId.get(match.id) : undefined
    views.set(key, record && (await canRead(record)) ? ceremonyView(record) : hiddenView("ceremony", ref.id, match.ambiguous))
  }

  for (const request of listRequests) {
    const bound = ceremonies.filter((c) => episodeOf(c)?.episode_path === request.episode)
    const readable = (await Promise.all(bound.map(async (c) => ((await canRead(c)) ? c : null)))).filter(
      (c): c is NonNullable<typeof c> => c !== null,
    )
    if (request.kind === "ceremonies") {
      lists.set(
        listKey(request.episode, "ceremonies"),
        readable
          .filter((c) => closingOf(c) === null)
          .sort((x, y) => Date.parse(x.timestamp) - Date.parse(y.timestamp))
          .map(ceremonyView),
      )
    } else {
      const held = new Set(readable.map((c) => c.circle_id).filter((id): id is string => Boolean(id)))
      const gathered = [...circles.values()].filter((c) => (c.episode_path === request.episode || held.has(c.id)) && circleReadable(c))
      lists.set(
        listKey(request.episode, "circles"),
        gathered.sort((x, y) => x.name.localeCompare(y.name)).map(circleView),
      )
    }
  }
}
