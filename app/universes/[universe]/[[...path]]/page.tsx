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

import { notFound, redirect } from "next/navigation"
import { BookOpen, Library, Orbit, ScrollText } from "lucide-react"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { Card } from "@/app/chronicle/components/Card"
import { Reference } from "@/app/chronicle/components/Reference"
import { canonicalUniverseRef, parseUniverseUri, universePageRoute } from "@/app/chronicle/lib/dsl"
import { hasReferences, prepareReferences } from "@/app/chronicle/lib/references"
import { PROSE_VARS } from "@/app/chronicle/lib/theme"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { addressParts, readersOf, routeOfTarget, textsOf, universeTarget, type OpenSeries, type OpenUniverse, type UniverseEpisode } from "@/lib/universes"
import { LINE, OpenRow, ROWS, UniversePage, count } from "../../components"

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

function SeriesCard({ open, one }: { open: OpenUniverse; one: OpenSeries }) {
  return (
    <Card title={one.series.title}>
      <div style={ROWS}>
        {one.isChronicle && <OpenRow href="/chronicle" icon={ScrollText} kind="chronicle" name="Its episodes, in the Chronicle" label={`Open ${one.series.title}`} />}
        {one.episodes.map((episode) => (
          <OpenRow
            key={episode.name}
            href={universePageRoute(addressParts(open.universe, one.series, episode))}
            icon={BookOpen}
            kind={`ep ${numberLabel(episode.number)}`}
            name={episode.title}
            fact={episode.audience === "public" ? "public" : undefined}
            label={`Open episode ${episode.number}, ${episode.title}`}
          />
        ))}
        {!one.isChronicle && one.episodes.length === 0 && <p style={LINE}>No episode yet.</p>}
      </div>
    </Card>
  )
}

async function EpisodeTexts({ one, episode }: { one: OpenSeries; episode: UniverseEpisode }) {
  const texts = textsOf(one.series, episode)
  if (texts.length === 0) return <Card title="Text"><p style={LINE}>{episode.goal || "Nothing is written here yet."}</p></Card>
  const references = texts.some((text) => hasReferences(text.markdown)) ? await prepareReferences(texts.map((text) => text.markdown), { externalLinksInNewTab: true }) : null
  return texts.map((text) => (
    <Card key={text.id} id={text.id} title={text.id === "script" ? "Script" : text.title}>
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
      <UniversePage back={into} title={episode.title} facts={[`episode ${numberLabel(episode.number)}`, series.series.title, episode.date, readBy(target.open, episode)]}>
        <Reference address={canonicalUniverseRef(parts)} kind="episode" icon={BookOpen} copies="address" />
        <EpisodeTexts one={series} episode={episode} />
      </UniversePage>
    )
  }

  const shown = target.at === "series" ? [target.series] : target.open.series
  const parts = addressParts(universe, target.at === "series" ? target.series.series : undefined)
  return (
    <UniversePage
      back={target.at === "series" ? into : all}
      title={target.at === "series" ? target.series.series.title : universe.title}
      facts={[count(shown.length, "series", "series"), ...(target.open.reads || universe.first ? [`read by ${readersOf(universe)}`] : ["what is public here"])].slice(target.at === "series" ? 1 : 0)}
    >
      <Reference address={canonicalUniverseRef(parts)} kind={target.at} icon={target.at === "series" ? Library : Orbit} copies="address" />
      {shown.map((one) => <SeriesCard key={one.series.id} open={target.open} one={one} />)}
    </UniversePage>
  )
}
