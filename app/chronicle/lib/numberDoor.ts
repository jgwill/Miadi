import { redirect } from "next/navigation"
import { getVisibleManifest } from "@/lib/chronicle-audience"
import { enrichManifest } from "./inference"
import { episodeNumberRoute } from "./resolveRef"

type Query = Promise<Record<string, string | string[] | undefined>>

/**
 * `/chronicle/44/threads` opens the page `/chronicle/44` leads to: a page under an
 * episode reads a folder name, and people hold the number. The number is looked up
 * in the catalog this reader may see, so a community episode's folder name never
 * reaches a visitor, who falls through to the page's own door (jgwill/Miadi#1347).
 */
export async function openPageOfNumber(episode: string, under: string[], searchParams?: Query): Promise<void> {
  if (!/^\d+$/.test(episode)) return
  const route = episodeNumberRoute(episode, enrichManifest(await getVisibleManifest()), under)
  if (!route) return
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries((await searchParams) ?? {})) {
    for (const one of [value].flat()) if (one !== undefined) query.append(key, one)
  }
  redirect(query.size > 0 ? `${route}?${query}` : route)
}
