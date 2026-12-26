/**
 * miadi-chronicle open door (v1).
 *
 * Contract: rispecs/miadi-chronicle-dsl/SPEC.md §4.1.
 *
 *   GET /api/chronicle/open?uri=<url-encoded miadi-chronicle URI>
 *
 * Answers with a redirect to the page the reference names, so anything that
 * can open a URL can open a reference. The miadi-terminal apt package
 * (jgwill/miadi-orchestration-kit) builds this URL from the Terminator plugin
 * and from the desktop scheme handler, and resolves nothing on the client.
 *
 * The Location is relative to the door (lib/door-location.ts), so the browser
 * stays on whichever front it came through — public, tailnet, loopback, or one
 * that serves Miadi under a prefix. A reference that names nothing is a
 * readable page in the browser that opened it, not a JSON error.
 */

import { NextRequest } from "next/server"
import { mayWrite } from "@/lib/api-access"
import { roomFileFor } from "@/app/chronicle/lib/roomFile"
import { getVisibleManifestFor, requestIsSignedIn } from "@/lib/chronicle-audience"
import { enrichManifest } from "@/app/chronicle/lib/inference"
import { NOTHING_OPEN_TO_YOU, chronicleUrisBeforeQtRewrite, featurePageRoute, foundationRoute, parseArtefactUri, parseCapabilityUri, parseFeatureUri, parseFoundationUri, parseMiadiChronicleUri, parseRiseUri, parseTmuxUri, parseUniverseUri, parseWheelRefUri } from "@/app/chronicle/lib/dsl"
import { capabilityInfoOf } from "@/lib/capability-info"
import { featureLookupOf } from "@/lib/feature-info"
import { routeOfTarget, universeTarget } from "@/lib/universes"
import { tmuxDoorAnswer } from "@/lib/tmux-info"
import { shownAccounts } from "@/lib/cockpit-accounts"
import { listingSourcesFor } from "@/lib/cockpit-viewer"
import { identityOf } from "@/lib/identity"
import { connectorRecordLocation, parseConnectorRecordRef } from "@/lib/connector-record-ref"
import { readLedger } from "@/lib/research"
import { doorRelative } from "@/lib/door-location"
import { artefactOpenLocation, riseOpenResolved } from "@/app/chronicle/lib/artefactRef"
import { episodeDiagramExists } from "@/app/chronicle/lib/diagram"
import { openRouteFor, openRouteForWheelRef, locationFor } from "@/app/chronicle/lib/openRef"
import { episodeOwnFoundation } from "@/app/chronicle/lib/episodeFoundations"
import { signInHref } from "@/lib/community/return-path"
import { FROM_WRITING_HOST } from "@/lib/writing-host.mjs"

export const dynamic = "force-dynamic"

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
}

type Action = { href: string; label: string }

function page(status: number, title: string, message: string, action: Action | Action[] = { href: "/chronicle", label: "Open the chronicle" }): Response {
  const actions = Array.isArray(action) ? action : [action]
  const body = [
    "<!doctype html>",
    '<html lang="en"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeHtml(title)}</title></head>`,
    '<body style="font-family: system-ui, sans-serif; max-width: 40rem; margin: 3rem auto; padding: 0 1rem">',
    `<h1 style="font-size: 1.4rem">${escapeHtml(title)}</h1>`,
    `<p>${escapeHtml(message)}</p>`,
    ...actions.map((a) => `<p><a href="${escapeHtml(a.href)}">${escapeHtml(a.label)}</a></p>`),
    "</body></html>",
  ].join("\n")
  return new Response(body, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  })
}

/**
 * From the writing host, whose sign-in stays on that host, a visitor here may simply not be
 * signed in here: say that, and come back (Episode 567, S3). Without the marker, null.
 */
async function visitorFromWritingHost(request: NextRequest, uri: string, named: string): Promise<Response | null> {
  if (request.nextUrl.searchParams.get("from") !== FROM_WRITING_HOST || (await requestIsSignedIn(request))) return null
  return page(404, "Sign in here to open this", `${named} does not open for a visitor here. Your sign-in on the writing host stays on that host.`, {
    href: signInHref(`/api/chronicle/open?uri=${encodeURIComponent(uri)}`),
    label: "Sign in here",
  })
}

export async function GET(request: NextRequest) {
  const uri = request.nextUrl.searchParams.get("uri")
  if (!uri) {
    return page(
      400,
      "No chronicle reference",
      "This address opens a miadi-chronicle reference: /api/chronicle/open?uri=miadi-chronicle:126",
    )
  }
  // A ceremony or circle opens its own page (SPEC §9); the page asks for a seat.
  const wheelRef = parseWheelRefUri(uri)
  if (wheelRef) {
    return new Response(null, {
      status: 302,
      headers: { Location: doorRelative(openRouteForWheelRef(wheelRef)), "Cache-Control": "no-store" },
    })
  }
  // A foundation packet opens its page (SPEC §10); the page says when there is no such packet.
  const foundation = parseFoundationUri(uri)
  if (foundation) {
    return new Response(null, {
      status: 302,
      headers: { Location: doorRelative(foundationRoute(foundation)), "Cache-Control": "no-store" },
    })
  }
  // A connector record (`inquiry:<uuid>`, `handoff:<uuid>`) opens on My Research, in the thread that holds it:
  // here when this host's ledger holds it, else on the public front, where the connector keeps its ledger.
  // The page says when the reader holds no such record (jgwill/Miadi#879).
  const record = parseConnectorRecordRef(uri)
  if (record) {
    const holds = (id: string) => readLedger().some((r) => r.id === id)
    return new Response(null, { status: 302, headers: { Location: doorRelative(connectorRecordLocation(record, holds, process.env.MIADI_PUBLIC_URL?.trim() || "https://miadi.sanctuaireagentique.com")), "Cache-Control": "no-store" } })
  }
  // A capability opens its page (Episode 568); an address the registry does not hold says so here.
  // A tmux session opens in the cockpit of the host that holds it (jgwill/Miadi#968).
  const tmux = parseTmuxUri(uri)
  if (tmux) {
    // Which accounts the cockpit shows is resolved for the person who asks (jgwill/Miadi#1165).
    const viewer = await identityOf(request).catch(() => null)
    const answer = tmuxDoorAnswer(tmux, uri, viewer !== null, viewer ? await shownAccounts(listingSourcesFor(viewer)) : undefined)
    if ("elsewhere" in answer) return page(404, "This session is on another host", answer.elsewhere, { href: "/tide", label: "Open this cockpit" })
    return new Response(null, { status: 302, headers: { Location: doorRelative(answer.location), "Cache-Control": "no-store" } })
  }
  const capability = parseCapabilityUri(uri)
  if (capability) {
    const info = capabilityInfoOf(capability)
    if (!info.exists || !info.route) {
      return page(404, "Capability not found", `${capability.canonical} names nothing the capability registry holds: ${capability.owner}/${capability.repo} provides no ${capability.kind} named ${capability.name} in the rows it has read.`)
    }
    return new Response(null, { status: 302, headers: { Location: doorRelative(info.route), "Cache-Control": "no-store" } })
  }
  // A feature opens its page when the owner hub holds its row (jgwill/medicine-wheel#195); else this says why.
  const feature = parseFeatureUri(uri)
  if (feature) {
    const { hub, record } = await featureLookupOf(feature)
    if (!record) {
      const why = hub.state === "no-hub"
        ? "this host reads no repository mapping hub (MIADI_REPOSITORY_MAPPING_HUB is not set)"
        : hub.state === "read"
          ? `the owner hub's features.jsonl holds no feature ${feature.slug} of ${feature.owner}/${feature.repo}`
          : "the repository mapping hub could not be read"
      return page(404, "Feature not found", `${feature.canonical} names nothing found: ${why}.`)
    }
    return new Response(null, { status: 302, headers: { Location: doorRelative(featurePageRoute(feature)), "Cache-Control": "no-store" } })
  }
  // A universe, a series or an episode in it opens its page (jgwill/Miadi#1264). When it is not there and when
  // it is not open to this reader the answer is the same, and a visitor is offered the sign-in in both cases.
  const universe = parseUniverseUri(uri)
  if (universe) {
    const signedIn = await requestIsSignedIn(request)
    const target = universeTarget(universe, { signedIn })
    if (!target) {
      return page(404, "Nothing here is open to you", NOTHING_OPEN_TO_YOU, signedIn ? { href: "/universes", label: "The universes open to you" } : { href: signInHref(`/api/chronicle/open?uri=${encodeURIComponent(uri)}`), label: "Sign in" })
    }
    return new Response(null, { status: 302, headers: { Location: doorRelative(routeOfTarget(target, universe.fragment)), "Cache-Control": "no-store" } })
  }
  // A spec opens in the room when the chronicle keeps it (jgwill/Miadi#769); else on GitHub wherever it
  // lives now: the default branch, an open pull request's branch, or the commit an episode recorded (#888).
  const rise = parseRiseUri(uri)
  if (rise) {
    const { url, location } = await riseOpenResolved(rise)
    if (!url) {
      return page(
        404,
        "Specification not found",
        `${rise.canonical} is on no branch looked at: ${(location?.checked ?? []).join("; ") || "nothing could be looked at"}. Pin it with @<commit>, or hold it on its episode with the commit it stands on.`,
      )
    }
    return new Response(null, { status: 302, headers: { Location: doorRelative(url), "Cache-Control": "no-store" } })
  }
  // A notebook opens at its public page; a review at its service's page; a prototype at its published address;
  // a tracing resource in the room of the episode holding it, or at the
  // provider's page when no episode holds it and the reader is signed in.
  // Nothing a visitor may not see is named (jgwill/Miadi#712).
  const artefact = parseArtefactUri(uri)
  if (artefact) {
    let visible: Set<string> | null = null
    try {
      visible = new Set((await getVisibleManifestFor(request)).episodes.map((e) => e.name))
    } catch {
      // The audience is unknown: nothing is visible, as the chronicle path below answers.
      visible = new Set()
    }
    const signedIn = artefact.kind === "tracing" ? await requestIsSignedIn(request) : false
    const location = await artefactOpenLocation(artefact, visible, { signedIn })
    if (!location) return (await visitorFromWritingHost(request, uri, artefact.canonical)) ?? page(404, "Artefact not found", `${artefact.canonical} names nothing this chronicle holds.`)
    return new Response(null, { status: 302, headers: { Location: doorRelative(location), "Cache-Control": "no-store" } })
  }

  // Konsole hands on miadi-chronicle://560 as miadi-chronicle://0.0.2.48 (Qt reads the number
  // as an IPv4 address), and 064 as 0.0.0.52, the address 52 also becomes (jgwill/Miadi#595).
  const readings = (chronicleUrisBeforeQtRewrite(uri) ?? [uri])
    .map((reading) => parseMiadiChronicleUri(reading))
    .filter((reading): reading is NonNullable<typeof reading> => reading !== null)
  const parsed = readings[0]
  if (!parsed) {
    return page(400, "Not a chronicle reference", `“${uri}” is not a miadi-chronicle reference.`)
  }

  // An unreadable chronicle root degrades to an empty catalog, which opens
  // nothing: the reader sees "not found", never a 500.
  let entries: ReturnType<typeof enrichManifest> = []
  try {
    entries = enrichManifest(await getVisibleManifestFor(request)) // a visitor resolves only public episodes (#712)
  } catch {}

  const fileFor = roomFileFor(await mayWrite(request))
  const opened = readings.flatMap((reading) => {
    const route = openRouteFor(
      reading,
      entries,
      episodeDiagramExists,
      (episode, topic) => episodeOwnFoundation(episode, topic).hasReadme,
      fileFor,
    )
    return route ? [{ reading, route }] : []
  })
  if (opened.length > 1) {
    return page(
      300,
      "Which episode?",
      `The terminal rewrote the reference as ${uri}. It was written as one of these.`,
      opened.map(({ reading }) => ({ href: `/api/chronicle/open?uri=${encodeURIComponent(reading.uri)}`, label: reading.uri })),
    )
  }
  const route = opened[0]?.route
  if (!route) {
    const askToSignIn = await visitorFromWritingHost(request, uri, parsed.uri)
    if (askToSignIn) return askToSignIn
    // The episode is here and what follows it names nothing: say which of the two is missing.
    const [first, ...rest] = parsed.segments
    const holder = first && rest.length > 0 ? openRouteFor(parseMiadiChronicleUri(`miadi-chronicle:${first}`)!, entries, () => false) : null
    if (holder) {
      return page(
        404,
        "Chronicle reference not found",
        `${parsed.uri} opens nothing: Episode ${first} holds no “${rest.join("/")}” that you can open. A chapter is written ${first}/2 or ${first}/chapter-02.`,
        { href: holder, label: `Open Episode ${first}` },
      )
    }
    return page(
      404,
      "Chronicle reference not found",
      `${parsed.uri} does not name an episode in this chronicle.`,
    )
  }
  return new Response(null, {
    status: 302,
    headers: { Location: doorRelative(locationFor(route)), "Cache-Control": "no-store" },
  })
}
