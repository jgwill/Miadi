import { notFound, redirect } from "next/navigation"
import { EPISODE_SEGMENT_PARAM, parseMiadiChronicleUri } from "../../lib/dsl"

/**
 * `/chronicle/596/chapter-03` is the web form of `miadi-chronicle://596/chapter-03`:
 * it opens the episode's room on that chapter (jgwill/Miadi#1347). Any other
 * second name is not a page, as before this route existed.
 */
export default async function EpisodeSegmentPage({ params }: { params: Promise<{ episode: string; segment: string }> }) {
  const { episode, segment } = await params
  const name = decodeURIComponent(segment)
  if (parseMiadiChronicleUri(`miadi-chronicle:x/${name}`)?.episodeSegment !== name) notFound()
  redirect(`/chronicle/${episode}?${EPISODE_SEGMENT_PARAM}=${encodeURIComponent(name)}`)
}
