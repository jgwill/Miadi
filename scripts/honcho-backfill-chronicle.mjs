#!/usr/bin/env node
/**
 * One-shot backfill: register existing miadi-chronicle episodes into the
 * Honcho chronicle registry (workspace $HONCHO_WORKSPACE_ID, session
 * chronicle-registry, peer miadi-chronicle).
 *
 * Idempotent: existing registrations (same episode number + dir) are skipped,
 * so re-running is safe. Duplicate episode NUMBERS across different dirs are
 * registered as-is — the census is where collisions become visible.
 *
 * Usage:
 *   HONCHO_URL=http://localhost:8133 [HONCHO_WORKSPACE_ID=miadi] \
 *   node scripts/honcho-backfill-chronicle.mjs [--root <dir>] [--dry-run] [--reconcile]
 *
 * --reconcile: registry rows whose dir no longer exists on disk (a rename or
 * renumber strands the registration — honcho-lab receipt §8.2) get their
 * metadata kind flipped to chronicle-episode-stale, so the census stops
 * answering with yesterday's truth. Metadata is the mutable truth; message
 * ids are opaque history.
 *
 * Default root: $MIADI_CHRONICLE_ROOT or /srv/miadi/episodes/miadi-chronicle
 */

import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, basename } from "node:path"
import { Honcho } from "@honcho-ai/sdk"

const CHRONICLE_PEER = "miadi-chronicle"
const CHRONICLE_SESSION = "chronicle-registry"
const EPISODE_KIND = "chronicle-episode"
const DIR_PATTERN = /^(\d{4}-\d{2}-\d{2})-episode-(\d+)-(.+)$/

function parseArgs(argv) {
  const parsed = { dryRun: false, reconcile: false }
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--dry-run") parsed.dryRun = true
    else if (argv[i] === "--reconcile") parsed.reconcile = true
    else if (argv[i] === "--root") {
      parsed.root = argv[i + 1]
      i += 1
    } else {
      console.error(`unknown argument: ${argv[i]}`)
      process.exit(2)
    }
  }
  return parsed
}

/** Minimal episode.yaml reader — only the flat scalar lines the vessel contract emits. */
function readManifest(dir) {
  try {
    const text = readFileSync(join(dir, "episode.yaml"), "utf8")
    const fields = {}
    for (const line of text.split("\n")) {
      const match = /^(episode|title|slug|date|goal):\s*(.+)$/.exec(line)
      if (!match) continue
      let value = match[2].trim()
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        try {
          value = value.startsWith('"') ? JSON.parse(value) : value.slice(1, -1)
        } catch {
          value = value.slice(1, -1)
        }
      }
      fields[match[1]] = value
    }
    return fields
  } catch {
    return {}
  }
}

function scanEpisodes(root) {
  const entries = []
  for (const name of readdirSync(root)) {
    const match = DIR_PATTERN.exec(name)
    if (!match) continue
    const full = join(root, name)
    if (!statSync(full).isDirectory()) continue
    const [, dirDate, numberText, dirSlug] = match
    const manifest = readManifest(full)
    entries.push({
      episode: Number(manifest.episode ?? numberText),
      slug: manifest.slug ?? dirSlug,
      title: manifest.title ?? dirSlug.replace(/-/g, " "),
      date: manifest.date ?? dirDate,
      goal: manifest.goal,
      dir: basename(name),
    })
  }
  return entries.sort((a, b) => a.episode - b.episode || a.dir.localeCompare(b.dir))
}

async function main() {
  const parsed = parseArgs(process.argv.slice(2))
  const root =
    parsed.root || process.env.MIADI_CHRONICLE_ROOT || "/srv/miadi/episodes/miadi-chronicle"

  const entries = scanEpisodes(root)
  const numbers = new Map()
  for (const entry of entries) {
    numbers.set(entry.episode, (numbers.get(entry.episode) ?? 0) + 1)
  }
  const duplicates = [...numbers.entries()].filter(([, count]) => count > 1)
  console.log(
    `scanned ${root}: ${entries.length} episodes, highest ${entries.at(-1)?.episode ?? "-"}, ` +
      `${duplicates.length} duplicated numbers${duplicates.length ? ` (${duplicates.map(([n]) => n).join(", ")})` : ""}`
  )

  if (parsed.dryRun) {
    console.log("dry run — nothing registered.")
    return
  }
  if (!process.env.HONCHO_URL) {
    console.error("HONCHO_URL is not set — nothing to backfill against.")
    process.exit(1)
  }

  const honcho = new Honcho({
    baseURL: process.env.HONCHO_URL,
    apiKey: process.env.HONCHO_API_KEY,
    workspaceId: process.env.HONCHO_WORKSPACE_ID || "miadi",
  })
  await honcho.peer(CHRONICLE_PEER, {
    metadata: { series: "miadi-chronicle" },
    configuration: { observeMe: false },
  })
  const session = await honcho.session(CHRONICLE_SESSION, {
    peers: [[CHRONICLE_PEER, { observeMe: false, observeOthers: false }]],
    metadata: { series: "miadi-chronicle" },
  })

  const existing = new Set()
  const registryRows = []
  const page = await session.messages({
    filters: { metadata: { kind: EPISODE_KIND } },
    size: 100,
  })
  for await (const message of page) {
    const meta = message.metadata || {}
    existing.add(`${meta.episode}::${meta.dir}`)
    registryRows.push({ id: message.id, metadata: meta })
  }

  if (parsed.reconcile) {
    const onDisk = new Set(entries.map((entry) => entry.dir))
    const stranded = registryRows.filter((row) => !onDisk.has(row.metadata.dir))
    for (const row of stranded) {
      await session.updateMessage(row.id, {
        ...row.metadata,
        kind: "chronicle-episode-stale",
        staleReason: "dir-missing-on-disk",
        staleAt: new Date().toISOString(),
      })
      console.log(
        `stale: ep${row.metadata.episode} ${row.metadata.dir} (marked chronicle-episode-stale)`
      )
    }
    console.log(`reconcile: ${stranded.length} stranded registration(s) marked stale`)
  }

  const pending = entries.filter((entry) => !existing.has(`${entry.episode}::${entry.dir}`))
  console.log(`already registered: ${entries.length - pending.length}; to register: ${pending.length}`)

  for (let offset = 0; offset < pending.length; offset += 100) {
    const batch = pending.slice(offset, offset + 100)
    await session.addMessages(
      batch.map((entry) => ({
        peerId: CHRONICLE_PEER,
        content: [
          `Episode ${entry.episode} — ${entry.title}`,
          entry.goal ? `goal: ${entry.goal}` : null,
          `dir: ${entry.dir}`,
        ]
          .filter(Boolean)
          .join("\n"),
        metadata: {
          kind: EPISODE_KIND,
          episode: entry.episode,
          slug: entry.slug,
          title: entry.title,
          date: entry.date,
          dir: entry.dir,
          series: "miadi-chronicle",
          source: "backfill",
        },
        createdAt: `${entry.date}T12:00:00Z`,
      }))
    )
    console.log(`registered ${Math.min(offset + 100, pending.length)}/${pending.length}`)
  }
  console.log("backfill complete.")
}

main().catch((error) => {
  console.error("backfill failed:", error?.message || error)
  process.exit(1)
})
