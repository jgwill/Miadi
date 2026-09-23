/**
 * An episode's title, read from its `episode.yaml` manifest. Server-only (it
 * reads the chronicle root). Shared by the episode wheel route and the
 * ceremony list, so a ceremony card can say which story it belongs to.
 */

import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { load as loadYaml } from "js-yaml"
import { chronicleRoot } from "@/app/chronicle/lib/getManifest"
import { EPISODE_PATH } from "@/lib/episode-wheel"

/** The manifest's title in `dir`. Absent when unreadable. */
export async function titleOf(dir: string): Promise<string | undefined> {
  try {
    const doc = loadYaml(await readFile(join(dir, "episode.yaml"), "utf8")) as { title?: unknown } | null
    return typeof doc?.title === "string" && doc.title.trim() ? doc.title.trim() : undefined
  } catch {
    return undefined
  }
}

/** The title of the episode folder `episodePath` under the chronicle root. Absent when the path is malformed or unreadable. */
export async function episodeTitle(episodePath: string): Promise<string | undefined> {
  if (!EPISODE_PATH.test(episodePath)) return undefined
  return titleOf(join(chronicleRoot(), episodePath))
}
