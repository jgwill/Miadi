import { randomUUID } from "node:crypto"
import { readFile, rename, writeFile } from "node:fs/promises"
import { isMap, isSeq, isScalar, parseDocument } from "yaml"
import {
  episodeStoryRelation, STORY_NODE_KIND, storyNodeId, toEpisodeStoryEntry,
  type EpisodeStoryEntry,
} from "@miadi/episodic-memory-schema"
import { projectLineageEdge } from "./lineage-edge.js"
import { failure, wheelJson } from "./review.js"

/** The episode lock is held by the caller throughout the read, append and landing. */
export async function recordStory(file: string, requested: EpisodeStoryEntry, dryRun: boolean) {
  const doc = parseDocument(await readFile(file, "utf8"))
  if (doc.errors.length || !isMap(doc.contents)) throw new Error("Cannot read the episode manifest")
  const list = doc.get("stories", true)
  if (list != null && !isSeq(list) && !(isScalar(list) && list.value == null)) {
    throw new Error("The stories field in episode.yaml must be a list")
  }
  if (isSeq(list)) {
    for (const item of list.items) {
      const entry = toEpisodeStoryEntry(isMap(item) ? item.toJSON() : null)
      if (entry && entry.id === requested.id && entry.store === requested.store) return { entry, created: false }
    }
    list.add(doc.createNode(requested))
  } else {
    doc.set("stories", doc.createNode([requested]))
  }
  if (!dryRun) {
    const temp = file + "." + randomUUID() + ".tmp"
    await writeFile(temp, String(doc))
    await rename(temp, file)
  }
  return { entry: requested, created: true }
}

export async function projectStory(wheelUrl: string, fromNodeId: string, entry: EpisodeStoryEntry,
  options: { dryRun: boolean; fetchImpl?: typeof fetch }) {
  const fetchImpl = options.fetchImpl ?? fetch
  const nodes = wheelUrl.replace(/\/+$/, "") + "/api/nodes"
  const id = storyNodeId(entry.store, entry.id)
  const url = nodes + "/" + encodeURIComponent(id)
  const read = await wheelJson(fetchImpl, url)
  let state = "already-present"
  if (!read.ok && read.status !== 404) throw new Error(failure("GET", url, read))
  if (!read.ok) {
    state = "skipped"
    if (!options.dryRun) {
      const post = await wheelJson(fetchImpl, nodes, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, type: "knowledge", direction: "south", name: entry.title ?? entry.id,
          metadata: { kind: STORY_NODE_KIND, store: entry.store, story_id: entry.id, format: entry.format } }),
      })
      if (!post.ok && post.status !== 409) throw new Error(failure("POST", nodes, post))
      state = post.ok ? "created" : "already-present"
    }
  }
  const edge = await projectLineageEdge(wheelUrl, {
    fromNodeId, toNodeId: id, relationshipType: episodeStoryRelation(entry), description: entry.description ?? "",
  }, options)
  return { node: { id, state }, edge }
}
