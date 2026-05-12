#!/usr/bin/env node

import { randomUUID } from "crypto"
import { mkdir, readFile, rename, writeFile } from "fs/promises"
import { dirname, join, resolve } from "path"
import { fileURLToPath } from "url"

const kinds = new Set(["status", "handoff", "decision", "risk", "request", "note"])
const scriptDir = dirname(fileURLToPath(import.meta.url))
const repoRoot = resolve(scriptDir, "..")
const manifestPath =
  process.env.ASSEMBLY_SIGNAL_MANIFEST ||
  join(repoRoot, ".miadi", "assembly-signal", "manifest.json")

const args = parseArgs(process.argv.slice(2))
const text = (args.text || args._.join(" ")).trim()

if (!text || args.help) {
  printUsage()
  process.exit(text ? 0 : 1)
}

const now = new Date().toISOString()
const signal = {
  id: `sig-${randomUUID()}`,
  timestamp: now,
  persona: normalize(args.persona, "mia").toLowerCase(),
  kind: kinds.has(args.kind) ? args.kind : "note",
  text,
  source: normalize(args.source, "script"),
  workingDirectory: normalize(args.cwd, process.cwd()),
  handled: false,
}

const manifest = await readManifest()
const nextManifest = {
  schemaVersion: 1,
  updatedAt: now,
  signals: [...manifest.signals, signal],
}

await writeManifest(nextManifest)

console.log(
  JSON.stringify(
    {
      success: true,
      id: signal.id,
      manifestPath,
      unhandledCount: nextManifest.signals.filter((item) => !item.handled).length,
    },
    null,
    2
  )
)

async function readManifest() {
  try {
    const raw = await readFile(manifestPath, "utf8")
    const parsed = JSON.parse(raw)
    return {
      schemaVersion: 1,
      updatedAt: typeof parsed.updatedAt === "string" ? parsed.updatedAt : now,
      signals: Array.isArray(parsed.signals) ? parsed.signals : [],
    }
  } catch (error) {
    if (error && error.code === "ENOENT") {
      return { schemaVersion: 1, updatedAt: now, signals: [] }
    }

    throw error
  }
}

async function writeManifest(manifest) {
  const tmpPath = `${manifestPath}.${process.pid}.${Date.now()}.tmp`

  await mkdir(dirname(manifestPath), { recursive: true })
  await writeFile(tmpPath, `${JSON.stringify(manifest, null, 2)}\n`, "utf8")
  await rename(tmpPath, manifestPath)
}

function parseArgs(rawArgs) {
  const parsed = { _: [] }

  for (let i = 0; i < rawArgs.length; i += 1) {
    const arg = rawArgs[i]

    if (!arg.startsWith("--")) {
      parsed._.push(arg)
      continue
    }

    const key = arg.slice(2)
    const next = rawArgs[i + 1]

    if (!next || next.startsWith("--")) {
      parsed[key] = true
      continue
    }

    parsed[key] = next
    i += 1
  }

  return parsed
}

function normalize(value, fallback) {
  return typeof value === "string" && value.trim() ? value.trim() : fallback
}

function printUsage() {
  console.log(`Usage:
  node scripts/assembly-signal-publish.mjs --persona mia --kind handoff --text "Review PR #123"
  node scripts/assembly-signal-publish.mjs "A short note from any shell process"

Options:
  --text <text>       Signal body
  --persona <id>      Persona id, default: mia
  --kind <kind>       status | handoff | decision | risk | request | note
  --source <source>   Origin label, default: script
  --cwd <path>        Provenance path, default: current working directory
`)
}
