/**
 * The filter of the Shared tab on /research (jgwill/Miadi#1237, Guillaume 2026-12-08): what other people
 * shared with the reader, narrowed to one talking circle or one episode. It is a view and grants nothing:
 * every report and record it lists is already one the reader may read, and the filter only hides the others.
 *
 * An item is under a circle when it reaches the reader through that circle. It is under an episode when it
 * is woven into that episode, cites it (`miadi-chronicle://<n>` among the refs it was saved with), or reaches
 * the reader through a circle opened for that episode (its Root Circle or any circle whose `episode_path` names
 * it, `circle_episodes` on the reading). This sorts what a reader already holds; it does not decide which circles
 * an episode audience admits, which stays held on jgwill/Miadi#1237.
 * No server import: the page runs it in the browser.
 */

export interface SharedFacetItem {
  access?: { routes?: ReadonlyArray<{ via: string; circle?: string; circle_name?: string }> }
  episodes?: ReadonlyArray<{ number?: number }>
  saved?: { refs?: ReadonlyArray<string> }
}

/** The episode each circle was opened for, by circle id (`ResearchReading.circle_episodes`). */
export type CircleEpisodes = Readonly<Record<string, number>>

export interface SharedFacets {
  circles: Array<{ id: string; name: string }>
  episodes: number[]
}

export interface SharedFilter {
  circle?: string | undefined
  episode?: number | undefined
}

const CHRONICLE = /^miadi-chronicle:(?:\/\/)?0*(\d+)(?:\/|$)/

/** An episode's number from its folder name, `2026-12-03-episode-587-…`. */
export function episodeNumberOfPath(path: string | undefined): number | undefined {
  const m = /(?:^|[-/])episode-0*(\d+)(?:-|$)/.exec(path ?? "")
  return m ? Number(m[1]) : undefined
}

/** The circles an item reaches the reader through. */
export function circlesOfShared(item: SharedFacetItem): Array<{ id: string; name: string }> {
  return (item.access?.routes ?? []).flatMap((r) => (r.via === "circle" && r.circle ? [{ id: r.circle, name: r.circle_name ?? r.circle }] : []))
}

/** The episodes an item is under: woven, cited, or through an episode's circle. */
export function episodesOfShared(item: SharedFacetItem, circleEpisodes: CircleEpisodes = {}): number[] {
  const found = new Set<number>()
  for (const e of item.episodes ?? []) if (typeof e.number === "number") found.add(e.number)
  for (const ref of item.saved?.refs ?? []) {
    const m = CHRONICLE.exec(ref.trim())
    if (m) found.add(Number(m[1]))
  }
  for (const c of circlesOfShared(item)) {
    const n = circleEpisodes[c.id]
    if (typeof n === "number") found.add(n)
  }
  return [...found]
}

/** What the filter offers for these items: each circle once, by name; each episode once, newest first. */
export function sharedFacets(items: ReadonlyArray<SharedFacetItem>, circleEpisodes: CircleEpisodes = {}): SharedFacets {
  const circles = new Map<string, string>()
  const episodes = new Set<number>()
  for (const item of items) {
    for (const c of circlesOfShared(item)) if (!circles.has(c.id)) circles.set(c.id, c.name)
    for (const n of episodesOfShared(item, circleEpisodes)) episodes.add(n)
  }
  return {
    circles: [...circles].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name)),
    episodes: [...episodes].sort((a, b) => b - a),
  }
}

/** Whether an item is under the chosen circle and episode. Nothing chosen: every item is. */
export function underFilter(item: SharedFacetItem, filter: SharedFilter, circleEpisodes: CircleEpisodes = {}): boolean {
  return (
    (!filter.circle || circlesOfShared(item).some((c) => c.id === filter.circle)) &&
    (filter.episode === undefined || episodesOfShared(item, circleEpisodes).includes(filter.episode))
  )
}

/** The items under the chosen circle and episode. */
export function filterShared<T extends SharedFacetItem>(items: ReadonlyArray<T>, filter: SharedFilter, circleEpisodes: CircleEpisodes = {}): T[] {
  return items.filter((item) => underFilter(item, filter, circleEpisodes))
}
