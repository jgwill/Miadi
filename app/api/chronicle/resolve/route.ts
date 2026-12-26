/**
 * miadi-chronicle:// resolution API (v1).
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §4.
 *
 *   GET /api/chronicle/resolve?uri=<url-encoded miadi-chronicle URI>
 *
 * The whole URI travels url-encoded inside `uri` so its #fragment survives
 * HTTP. A parseable-but-unknown episode is a 200 with resolved:false — a
 * broken reference is data, not a server error. Missing/invalid input is a
 * 400 carrying a usage document, so the endpoint describes itself.
 */

import { NextRequest, NextResponse } from "next/server"
import { getVisibleManifestFor, requestIsSignedIn } from "@/lib/chronicle-audience"
import { mayWrite } from "@/lib/api-access"
import { riseLocalPath } from "@miadi/inquiry-weave"
import { enrichManifest } from "@/app/chronicle/lib/inference"
import { canonicalWheelRef, parseArtefactUri, parseCapabilityUri, parseFeatureUri, parseFoundationUri, parseMiadiChronicleUri, parsePersonUri, parseRiseUri, parseTmuxUri, parseUniverseUri, parseWheelRefUri } from "@/app/chronicle/lib/dsl"
import { personInfoOf } from "@/lib/person-info"
import { tmuxInfoOf } from "@/lib/tmux-info"
import { shownAccounts } from "@/lib/cockpit-accounts"
import { listingSourcesFor } from "@/lib/cockpit-viewer"
import { identityOf } from "@/lib/identity"
import { capabilityInfoOf } from "@/lib/capability-info"
import { featureInfoOf } from "@/lib/feature-info"
import { chronicleTarget, universeInfoOf } from "@/lib/universes"
import { requireApiAccess } from "@/lib/api-access"
import { artefactInfoOf, reviewHolderCount, reviewHoldersFor, riseInfoOf } from "@/app/chronicle/lib/artefactRef"
import { foundationInfoOf } from "@/lib/foundations"
import { episodeOwnFoundation } from "@/app/chronicle/lib/episodeFoundations"
import { wheelListKind, wheelListEpisodeSegments } from "@/app/chronicle/lib/wheelListRef"
import { openRouteForWheelRef } from "@/app/chronicle/lib/openRef"
import { resolveChronicleRef } from "@/app/chronicle/lib/resolveRef"
import { isInventoryRef, inventoryEpisodeSegments, INVENTORY_ARTIFACT_SEGMENT } from "@/app/chronicle/lib/inventoryRef"
import {
  isExplicitDiagramRef,
  isDiagramCandidate,
  diagramEpisodeSegments,
  diagramName,
} from "@/app/chronicle/lib/diagramRef"
import { loadEpisodeDiagram, episodeDiagramExists } from "@/app/chronicle/lib/diagram"
import { loadEpisodeInventory } from "@/app/chronicle/lib/inventory"

export const dynamic = "force-dynamic"

const USAGE = {
  usage: "GET /api/chronicle/resolve?uri=<url-encoded miadi-chronicle:, miadi-foundation:, miadi-ceremony:, miadi-circle:, miadi-notebook:, miadi-prototype:, miadi-pde:, miadi-review:, miadi-tracing:, miadi-capability:, miadi-feature:, miadi-universe:, miadi-tmux:, miadi-person: or rise:// URI>",
  example:
    "/api/chronicle/resolve?uri=" +
    encodeURIComponent("miadi-chronicle://092/126?mood=soft#scene=river"),
  spec: "rispecs/miadi-chronicle-dsl/SPEC.md",
}

export async function GET(request: NextRequest) {
  const uri = request.nextUrl.searchParams.get("uri")
  if (!uri) {
    return NextResponse.json({ ok: false, error: "missing uri parameter", ...USAGE }, { status: 400 })
  }

  // A ceremony or circle (SPEC §9): its kind, id and page, and nothing the
  // wheel holds about it. This door is public; the page asks for a seat.
  const wheelRef = parseWheelRefUri(uri)
  if (wheelRef) {
    return NextResponse.json({
      ok: true,
      uri: wheelRef.uri,
      wheelRef: {
        kind: wheelRef.kind,
        id: wheelRef.id,
        canonical: canonicalWheelRef(wheelRef.kind, wheelRef.id),
        route: openRouteForWheelRef(wheelRef),
      },
    })
  }

  // A foundation packet (SPEC §10, jgwill/Miadi#713): public grounding, so the
  // door answers what the packet is and where its page lives, for any reader.
  const foundation = parseFoundationUri(uri)
  if (foundation) {
    return NextResponse.json({
      ok: true,
      uri: foundation.uri,
      canonical: foundation.canonical,
      foundation: foundationInfoOf(foundation),
    })
  }

  // A tmux session (jgwill/Miadi#968): the address read back for a visitor; for a person signed in, whether
  // this front's cockpit opens it. Never whether the session is alive.
  const tmux = parseTmuxUri(uri)
  if (tmux) {
    const viewer = await identityOf(request).catch(() => null)
    const artefact = tmuxInfoOf(tmux, { signedIn: viewer !== null, shown: viewer ? await shownAccounts(listingSourcesFor(viewer)) : undefined })
    return NextResponse.json({ ok: artefact.exists, uri: tmux.uri, canonical: tmux.canonical, artefact })
  }

  // A person (jgwill/Miadi#1058): for a person signed in, the name and whether they are human or an agent,
  // as the directory shows any signed-in caller; for a visitor, nothing. Never an email.
  const person = parsePersonUri(uri)
  if (person) {
    const artefact = await personInfoOf(person, { signedIn: await requestIsSignedIn(request) })
    return NextResponse.json({ ok: artefact.exists, uri: person.uri, canonical: person.canonical, artefact })
  }

  // A capability (Episode 568): whether the registry holds it and its page, for any reader; what its
  // files say and the version released only for a reader the registry's read tier admits.
  const capability = parseCapabilityUri(uri)
  if (capability) {
    const detail = (await requireApiAccess(request, { readOnly: true })) === null
    const info = capabilityInfoOf(capability, { detail })
    return NextResponse.json({ ok: info.exists, uri: capability.uri, canonical: capability.canonical, artefact: info })
  }

  // A feature (jgwill/medicine-wheel#195): whether the owner hub holds its row and its page, for any reader;
  // what the row says and its stage only for a reader the registry's read tier admits.
  const feature = parseFeatureUri(uri)
  if (feature) {
    const detail = (await requireApiAccess(request, { readOnly: true })) === null
    const info = await featureInfoOf(feature, { detail })
    return NextResponse.json({ ok: info.exists, uri: feature.uri, canonical: feature.canonical, artefact: info })
  }

  // A universe, a series or an episode in it (jgwill/Miadi#1264): its title for a reader it is open to, and
  // for anyone else the answer an address that names nothing gets. An episode of the Chronicle is looked for
  // among those this reader sees.
  const universe = parseUniverseUri(uri)
  if (universe) {
    const info = await universeInfoOf(universe, { signedIn: await requestIsSignedIn(request) }, async (episode) => chronicleTarget(episode, enrichManifest(await getVisibleManifestFor(request))))
    return NextResponse.json({ ok: info.exists, uri: universe.uri, canonical: universe.canonical, artefact: info })
  }

  // An artefact (notebook, prototype, decomposition, review, tracing resource) or a spec (jgwill/Miadi#769):
  // the holder episode and a title for a viewer who may see that episode, and
  // the open door; never an editing address, a provider project id or a host path.
  // A review also answers every holder the viewer may see, so its page can say where it is used (#713).
  const artefact = parseArtefactUri(uri)
  const rise = artefact ? null : parseRiseUri(uri)
  if (artefact || rise) {
    let visible: Set<string> | null = null
    try {
      visible = new Set((await getVisibleManifestFor(request)).episodes.map((e) => e.name))
    } catch {
      // The audience is unknown: nothing is visible, as the chronicle path below answers.
      visible = new Set()
    }
    const signedIn = artefact?.kind === "pde" || artefact?.kind === "tracing" ? await requestIsSignedIn(request) : false
    const info = artefact ? await artefactInfoOf(artefact, visible, { signedIn }) : await riseInfoOf(rise!, visible)
    // A spec's file on this host is for a viewer who may write, for their terminal; a reader never learns a host path (review F21).
    const local = rise && (await mayWrite(request)) ? riseLocalPath(rise) : null
    const holders = artefact?.kind === "review" ? reviewHoldersFor(artefact.id, visible) : undefined
    // How many episodes hold it, hidden ones included: the review service says whether a review is held
    // from this, since it asks as a visitor and a community holder is not named to one (jgwill/Miadi#1032).
    const holderCount = artefact?.kind === "review" ? reviewHolderCount(artefact.id) : undefined
    return NextResponse.json({ ok: info.exists, uri: (artefact ?? rise)!.uri, canonical: (artefact ?? rise)!.canonical, artefact: info, ...(holders ? { holders, holder_count: holderCount } : {}), ...(local ? { host: { local_path: local } } : {}) })
  }

  const parsed = parseMiadiChronicleUri(uri)
  if (!parsed) {
    return NextResponse.json(
      { ok: false, error: "not a valid miadi-chronicle URI", uri, ...USAGE },
      { status: 400 },
    )
  }

  // Missing/unreadable chronicle root degrades to an empty catalog: the URI
  // still parses, resolution reports resolved:false — data, not a 500.
  let entries: ReturnType<typeof enrichManifest> = []
  try {
    entries = enrichManifest(await getVisibleManifestFor(request)) // a visitor resolves only public episodes (#712)
  } catch {}
  // An artifact reference resolves its EPISODE, not the reserved segment: the
  // segment is stripped before matching, exactly as it is for the browser page
  // and for `inquiry-weave resolve`. Without this the most common artifact
  // reference resolved to nothing over HTTP while the page resolved it fine —
  // the same contract answering two different ways depending on the door.
  // Foundations first, as the page decides them: a topic that spells a
  // reserved word (`550/foundations/ceremonies`) still names a packet, and a
  // named diagram stays a diagram (#713 review F3, F4).
  const foundations = parsed.artifact === "foundations" && !isExplicitDiagramRef(parsed)
  const listKind = foundations ? null : wheelListKind(parsed)
  const resolution = resolveChronicleRef(
    foundations
      ? { ...parsed, segments: parsed.episodeSegments }
      : isInventoryRef(parsed)
        ? { ...parsed, segments: inventoryEpisodeSegments(parsed) }
        : listKind
          ? { ...parsed, segments: wheelListEpisodeSegments(parsed) }
          : parsed,
    entries,
  )

  // Artifact references (SPEC §7): the agent seam — resolve → absolute path →
  // point any existing tool (set_project_file, a canvas ?doc=) at it. The
  // bare diagram form is admitted by existence, never by guessing.
  let artifact: { kind: string; name: string; path: string | null; exists: boolean } | null = null
  let episodeFoundation: ReturnType<typeof episodeOwnFoundation> | undefined
  if (foundations) {
    const ep = resolution.target
    if (ep.resolved && ep.name) {
      if (parsed.artifactName) {
        episodeFoundation = episodeOwnFoundation(ep.name, parsed.artifactName)
        artifact = { kind: "foundation", name: parsed.artifactName, path: null, exists: episodeFoundation.exists }
      } else {
        // The list is the episode's manifest; GET /api/chronicle/episodes/{ref}/foundations reads it.
        artifact = { kind: "foundations", name: "foundations", path: null, exists: true }
      }
    }
  } else if (listKind) {
    // An episode list (SPEC §9.3) lives on the wheel and is read per reader on
    // the page; this public door names it and lists nothing.
    if (resolution.target.resolved) artifact = { kind: listKind, name: listKind, path: null, exists: true }
  } else if (isInventoryRef(parsed)) {
    const ep = resolution.target
    if (ep.resolved && ep.name) {
      const inv = await loadEpisodeInventory(ep.name)
      artifact = {
        kind: INVENTORY_ARTIFACT_SEGMENT,
        name: INVENTORY_ARTIFACT_SEGMENT,
        path: inv.artifact.path ?? null,
        exists: inv.artifact.found,
      }
    }
  } else if (
    isExplicitDiagramRef(parsed) ||
    (isDiagramCandidate(parsed) &&
      !resolution.target.resolved &&
      (() => {
        const ep = resolveChronicleRef({ ...parsed, segments: diagramEpisodeSegments(parsed) }, entries).target
        return !!(ep.resolved && ep.name && episodeDiagramExists(ep.name, diagramName(parsed)))
      })())
  ) {
    const ep = resolveChronicleRef({ ...parsed, segments: diagramEpisodeSegments(parsed) }, entries).target
    if (ep.resolved && ep.name) {
      const d = loadEpisodeDiagram(ep.name, diagramName(parsed))
      artifact = { kind: "diagram", name: d.name, path: d.path, exists: d.found }
    }
  }

  return NextResponse.json({
    ok: true,
    uri: parsed.uri,
    parsed: {
      episodePath: parsed.episodePath,
      segments: parsed.segments,
      query: parsed.query,
      options: parsed.options,
      fragment: parsed.fragment ?? null,
    },
    resolution,
    artifact,
    ...(episodeFoundation ? { episodeFoundation } : {}),
  })
}
