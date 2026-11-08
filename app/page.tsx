import type { Metadata } from "next"
import { circleFromNode } from "@medicine-wheel/community-identity"
import { Wall } from "@/components/wall/wall"
import { SignedOutArrival, type PublicCircle, type PublicEpisode } from "@/components/wall/signed-out-arrival"
import { getVisibleManifest } from "@/lib/chronicle-audience"
import { SITE_NAME } from "@/lib/page-title"
import { currentIdentity } from "@/lib/session"
import { wheel } from "@/lib/wheel"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: { absolute: SITE_NAME },
  description: "Miadi Factory: agent-made work you can inspect and revisit, held in talking circles and a public chronicle.",
}

/**
 * The arrival page. A person signed in reads the wall of the circles they sit
 * in (components/wall). A visitor reads what the Factory is for, the doors in,
 * the episodes open to everyone and the circles marked public. The Forge
 * thread that lived here moved to /forge.
 */
export default async function Home() {
  const identity = await currentIdentity()
  if (identity && !identity.system) return <Wall />
  const [episodes, circles] = await Promise.all([publicEpisodes(), publicCircles()])
  return <SignedOutArrival episodes={episodes} circles={circles} />
}

/** The newest episodes a visitor may see, as the /chronicle shelf decides. */
async function publicEpisodes(): Promise<PublicEpisode[]> {
  try {
    const manifest = await getVisibleManifest()
    return [...manifest.episodes]
      .filter((e) => e.title)
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "") || (b.number ?? 0) - (a.number ?? 0))
      .slice(0, 6)
      .map((e) => ({ name: e.name, ...(e.number !== undefined ? { number: e.number } : {}), ...(e.title ? { title: e.title } : {}), ...(e.date ? { date: e.date } : {}) }))
  } catch {
    return []
  }
}

/** Active circles whose facilitator marked them public: name, intention, direction. */
async function publicCircles(): Promise<PublicCircle[]> {
  try {
    const nodes = await wheel().nodes.list({ type: "circle", limit: "all" })
    return nodes.items
      .map(circleFromNode)
      .filter((c): c is NonNullable<typeof c> => c !== null && c.active && c.is_public)
      .map((c) => ({ id: c.id, name: c.name, ...(c.intention ? { intention: c.intention } : {}), ...(c.direction ? { direction: c.direction } : {}) }))
  } catch {
    return []
  }
}
