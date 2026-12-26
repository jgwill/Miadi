/**
 * /universes/<name>, /universes/<name>/<series> and /universes/<name>/<series>/<n>:
 * a universe, a series of it, an episode to read (jgwill/Miadi#1264, V13).
 *
 * The path is read as the address `miadi-universe://<name>/…`, so the page and
 * the address can never disagree. An address that is right but not the one the
 * factory writes (an id, a former name, a series left out) goes to the one it
 * writes. An episode of the Miadi Chronicle opens in the Chronicle, whose pages
 * stay where they are. Nothing is written from here.
 */

import Link from "next/link"
import { notFound, redirect } from "next/navigation"
import { ArrowUpRight } from "lucide-react"
import { linkBareReferences } from "@miadi/inquiry-weave/references"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { Card } from "@/app/chronicle/components/Card"
import { canonicalUniverseRef, parseUniverseUri, universePageRoute } from "@/app/chronicle/lib/dsl"
import { hasReferences, prepareReferences } from "@/app/chronicle/lib/references"
import { PALETTE, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { addressParts, readersOf, routeOfTarget, textsOf, universeTarget, type OpenSeries, type OpenUniverse, type UniverseEpisode } from "@/lib/universes"
import { LINE, ROWS, UniversePage, count, whoReads } from "../../components"
import { OpenRow, UniverseAddress } from "../../rows"

export const dynamic = "force-dynamic"

const decoded = (segment: string): string => {
  try {
    return decodeURIComponent(segment)
  } catch {
    return segment
  }
}

const numberLabel = (n: number) => String(n).padStart(3, "0")
const readBy = (open: OpenUniverse, episode: UniverseEpisode) => (episode.audience === "public" ? "public: read by everyone" : `read by ${readersOf(open.universe)}`)

/**
 * The episodes of a series. On the universe's page its name opens the series; on
 * its own page the title has said it. The Chronicle opens by its row alone: its
 * episodes are on its own shelf.
 */
function SeriesCard({ open, one, alone }: { open: OpenUniverse; one: OpenSeries; alone: boolean }) {
  const title = alone ? "Episodes" : one.isChronicle ? one.series.title : (
    <Link href={universePageRoute(addressParts(open.universe, one.series))} className="miadi-press" title={`Open the series ${one.series.title}`} style={{ display: "inline-flex", alignItems: "center", gap: 4, minHeight: 34, margin: "-8px 0", paddingRight: 6, borderRadius: 8, color: PALETTE.accent, textDecoration: "none" }}>
      {one.series.title}
      <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
    </Link>
  )
  return (
    <Card title={title}>
      <div style={ROWS}>
        {one.isChronicle && <OpenRow href="/chronicle" about="chronicle" name="Its episodes, on their own shelf" label={`Open ${one.series.title}`} />}
        {one.episodes.map((episode) => (
          <OpenRow
            key={episode.name}
            href={universePageRoute(addressParts(open.universe, one.series, episode))}
            about="episode"
            kind={`ep ${numberLabel(episode.number)}`}
            name={episode.title}
            audience={episode.audience}
            label={`Open episode ${episode.number}, ${episode.title}`}
          />
        ))}
        {!one.isChronicle && one.episodes.length === 0 && <p style={LINE}>No episode yet.</p>}
      </div>
    </Card>
  )
}

async function EpisodeTexts({ one, episode }: { one: OpenSeries; episode: UniverseEpisode }) {
  // An address written as it is, with no brackets around it, is a link too: it is how one goes elsewhere from a text.
  const texts = textsOf(one.series, episode).map((text) => ({ ...text, markdown: linkBareReferences(text.markdown) }))
  if (texts.length === 0) return <Card title="Text"><p style={LINE}>{episode.goal || "Nothing is written here yet."}</p></Card>
  const references = texts.some((text) => hasReferences(text.markdown)) ? await prepareReferences(texts.map((text) => text.markdown), { externalLinksInNewTab: true }) : null
  return texts.map((text) => (
    <Card key={text.id} id={text.id} title={text.id === "script" ? "Script" : `${text.id.replace("-", " ")} · ${text.title}`}>
      <MarkdownDocument pageTitle={text.title} idPrefix={`${text.id}-`} style={PROSE_VARS} urlTransform={references?.urlTransform} components={references ? { a: references.a } : undefined}>
        {references ? references.transform(text.markdown) : text.markdown}
      </MarkdownDocument>
    </Card>
  ))
}

export default async function OneUniversePage({ params }: { params: Promise<{ universe: string; path?: string[] }> }) {
  const { universe: word, path = [] } = await params
  const segments = [word, ...path].map(decoded)
  const parsed = parseUniverseUri(`miadi-universe://${segments.join("/")}`)
  const target = parsed && universeTarget(parsed, { signedIn: await readerIsSignedIn() })
  if (!target) notFound()

  const route = routeOfTarget(target)
  if (target.at === "chronicle" || route.split("#")[0] !== universePageRoute({ universe: segments[0]!, episodePath: segments.slice(1).join("/") })) redirect(route)

  const { universe } = target.open
  const all = { href: "/universes", label: "Universes" }
  const into = { href: universePageRoute(addressParts(universe)), label: universe.title }

  if (target.at === "episode") {
    const { series, episode } = target
    const parts = addressParts(universe, series.series, episode)
    return (
      <UniversePage up={[all, into, { href: universePageRoute(addressParts(universe, series.series)), label: series.series.title }]} title={episode.title} facts={[`episode ${numberLabel(episode.number)}`, episode.date, readBy(target.open, episode)]}>
        <UniverseAddress address={canonicalUniverseRef(parts)} about="episode" />
        <EpisodeTexts one={series} episode={episode} />
      </UniversePage>
    )
  }

  const shown = target.at === "series" ? [target.series] : target.open.series
  const parts = addressParts(universe, target.at === "series" ? target.series.series : undefined)
  return (
    <UniversePage
      up={target.at === "series" ? [all, into] : [all]}
      title={target.at === "series" ? target.series.series.title : universe.title}
      facts={[count(shown.length, "series", "series"), whoReads(universe, target.open.reads)].slice(target.at === "series" ? 1 : 0)}
    >
      <UniverseAddress address={canonicalUniverseRef(parts)} about={target.at} />
      {shown.map((one) => <SeriesCard key={one.series.id} open={target.open} one={one} alone={target.at === "series"} />)}
    </UniversePage>
  )
}
