#!/usr/bin/env node
/**
 * Bootstrap Miadi personas as Honcho peers.
 *
 * Idempotent: peers are get-or-create; cards are overwritten on each run.
 * Creates one peer per persona in data/personas.json (card composed from
 * description, capabilities, traits, and memory scope; MIA.md / MIETTE.md
 * identity distillations when present) plus the default human peer.
 *
 * Usage:
 *   HONCHO_URL=http://localhost:8000 [HONCHO_API_KEY=...] \
 *   [HONCHO_WORKSPACE_ID=miadi-dev] node scripts/honcho-bootstrap-peers.mjs
 */

import { readFileSync, existsSync } from "node:fs"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { Honcho } from "@honcho-ai/sdk"

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..")

// Root identity documents per agentId, when they exist
const IDENTITY_DOCS = {
  Mia: "MIA.md",
  Miette: "MIETTE.md",
}

function toPeerId(raw) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]+/g, "")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

function identityDistillation(agentId) {
  const doc = IDENTITY_DOCS[agentId]
  if (!doc) return null
  const path = join(ROOT, doc)
  if (!existsSync(path)) return null
  const text = readFileSync(path, "utf-8")
  // First substantial paragraph (skip headings and blank lines)
  const paragraph = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .find((p) => p.length > 40 && !p.startsWith("#"))
  if (!paragraph) return null
  return `${paragraph.replace(/\s+/g, " ").slice(0, 500)} (source: ${doc})`
}

function buildCard(persona) {
  const card = [
    `${persona.name}: ${persona.description}`,
    `Capabilities: ${(persona.capabilities || []).join(", ")}`,
  ]
  if (persona.personalityTraits?.length) {
    card.push(
      `Personality: ${persona.personalityTraits
        .map((t) => `${t.name} (${t.value})`)
        .join(", ")}`
    )
  }
  if (persona.memoryScope) {
    card.push(
      `Memory scope: ${(persona.memoryScope.patterns || []).join(", ")} — retention: ${persona.memoryScope.retention || "unspecified"}`
    )
    if (persona.memoryScope.ceremonialPhases?.length) {
      card.push(`Ceremonial phases: ${persona.memoryScope.ceremonialPhases.join(", ")}`)
    }
  }
  const identity = identityDistillation(persona.agentId)
  if (identity) card.push(`Identity: ${identity}`)
  return card
}

async function main() {
  if (!process.env.HONCHO_URL) {
    console.error("HONCHO_URL is not set — nothing to bootstrap.")
    process.exit(1)
  }

  const workspaceId = process.env.HONCHO_WORKSPACE_ID || "miadi"
  const honcho = new Honcho({
    baseURL: process.env.HONCHO_URL,
    apiKey: process.env.HONCHO_API_KEY,
    workspaceId,
  })

  const { personas } = JSON.parse(
    readFileSync(join(ROOT, "data", "personas.json"), "utf-8")
  )

  const rows = []
  for (const persona of personas) {
    const peerId = toPeerId(persona.id)
    const observeMe = persona.memoryScope?.retention === "permanent"
    const peer = await honcho.peer(peerId, {
      metadata: { agentId: persona.agentId, defaultMode: persona.defaultMode },
      configuration: { observeMe },
    })
    const card = buildCard(persona)
    await peer.setCard(card)
    rows.push({ peer: peerId, observeMe, cardLines: card.length })
  }

  const userPeerId = toPeerId(process.env.HONCHO_DEFAULT_USER_PEER || "guillaume")
  const userPeer = await honcho.peer(userPeerId, {
    metadata: { kind: "human" },
    configuration: { observeMe: true },
  })
  await userPeer.setCard([
    `${userPeerId}: primary human peer of the Miadi platform.`,
  ])
  rows.push({ peer: userPeerId, observeMe: true, cardLines: 1 })

  console.log(`\nWorkspace: ${workspaceId} @ ${process.env.HONCHO_URL}`)
  console.table(rows)
  console.log(`${rows.length} peers bootstrapped.`)
}

main().catch((error) => {
  console.error("Bootstrap failed:", error?.message || error)
  process.exit(1)
})
