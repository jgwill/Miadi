/**
 * The episode a circle or a ceremony serves, as its context card shows it
 * (components/ceremony/room-context.tsx, jgwill/Miadi#1061): number, title,
 * goal, status and date, read from the episode folder by `readEpisodeSummary`
 * (@miadi/episode-vessel). Server-only. Null when the folder cannot be read
 * on this host: the card then shows the circle's intention alone.
 */

import { readEpisodeSummary } from "@miadi/episode-vessel"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { EPISODE_PATH } from "@/lib/episode-wheel"

export interface RoomEpisodeSummary {
  title: string
  goal: string
  status: string
  number_label: string
  date: string
}

export function roomEpisodeSummary(episodePath: string | null | undefined): RoomEpisodeSummary | null {
  if (!episodePath || !EPISODE_PATH.test(episodePath)) return null
  try {
    const s = readEpisodeSummary(episodePath, { root: chronicleRoot() })
    return { title: s.title, goal: s.goal, status: s.status, number_label: s.numberLabel, date: s.date }
  } catch {
    return null
  }
}
