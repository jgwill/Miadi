import assert from "node:assert/strict"
import { createHash } from "node:crypto"
import * as fs from "node:fs"
import * as os from "node:os"
import * as path from "node:path"
import { test } from "node:test"

import type { PlanPerspectiveRecord } from "@miadi/hooks-core"

import {
  MAX_PERSPECTIVE_BODY_BYTES,
  normalizePerspectiveEpisodes,
  parsePerspectiveNarrative,
  perspectiveRecordId,
  projectPerspectiveRecord,
  toPerspectiveRecord,
} from "../src/index"

const NOW = new Date("2026-07-15T18:00:00.000Z")
const SOURCE = {
  system: "claude-plan-insights",
  agent: "miette",
  channel: "cli",
}

function makeFixture(perspective: string): {
  root: string
  record: PlanPerspectiveRecord
  planContent: string
} {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "plan-insight-record-"))
  const sessionDir = path.join(root, "5aa618e3-test-session")
  const plansDir = path.join(sessionDir, "plans")
  const planPath = path.join(plansDir, "session_5aa618e3_2607151800.md")
  const perspectivePath = path.join(plansDir, "miette_perspective.md")
  const planContent = "# Plan\n\nCarry Miette perspectives into relation.\n"
  fs.mkdirSync(plansDir, { recursive: true })
  fs.writeFileSync(planPath, planContent)
  fs.writeFileSync(perspectivePath, perspective)
  fs.writeFileSync(
    path.join(sessionDir, "_claude_user_inputs.jsonl"),
    [
      JSON.stringify({
        prompt: "Keep the mystery boundary and carry the WHY.",
        timestamp: "2026-07-15T16:00:00-04:00",
      }),
      JSON.stringify({
        prompt: "Make each episode able to see the perspective.",
        timestamp: "2026-07-15T16:30:00-04:00",
      }),
    ].join("\n"),
  )
  return {
    root,
    record: {
      session_id: "5aa618e3-test-session",
      session_dir: sessionDir,
      perspective_path: perspectivePath,
      plan_paths: [planPath],
      latest_plan_path: planPath,
      modified_at: "2026-07-15T20:35:00.000Z",
    },
    planContent,
  }
}

test("projects the real V1 perspective shape into one relational record", () => {
  const fixture = makeFixture(`🌸 Miette's Perspective — The Loom Keeps the Why

## I. The Vision

### The Why

The perspective remains authoritative in its session folder.
`)
  try {
    const record = toPerspectiveRecord(fixture.record, {
      source: SOURCE,
      episodes: [
        { path: "2026-07-13-episode-130-inquiry-weave" },
        { path: "2026-07-13-episode-130-inquiry-weave", number: 130 },
      ],
      now: () => NOW,
    })

    assert.equal(record.id, perspectiveRecordId(fixture.record.session_id))
    assert.equal(record.perspective, 1)
    assert.equal(record.narrative.title, "The Loom Keeps the Why")
    assert.equal(record.narrative.mia_context, undefined)
    assert.equal(
      record.plan.plan_sha256,
      createHash("sha256").update(fixture.planContent).digest("hex"),
    )
    assert.equal(record.plan.plan_filename, path.basename(record.plan.plan_path))
    assert.deepEqual(record.episodes, [
      { path: "2026-07-13-episode-130-inquiry-weave", number: 130 },
    ])
    assert.equal(record.lineage.input_count, 2)
    assert.equal(record.lineage.first_input_at, "2026-07-15T20:00:00.000Z")
    assert.equal(record.lineage.last_input_at, "2026-07-15T20:30:00.000Z")
    assert.equal(record.lineage.excerpts, undefined)
    assert.deepEqual(record.source, {
      package: "@miadi/plan-insight",
      generator: {
        system: "claude-plan-insights",
        agent: "miette",
      },
      registered_at: NOW.toISOString(),
      updated_at: NOW.toISOString(),
    })
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})

test("parses the Mia context when present and fails open on structureless prose", () => {
  const structured = parsePerspectiveNarrative(`# 🌸 Miette's Perspective — Relation

🧠 Mia: Desired outcome — the perspective becomes visible.
Current reality — one file exists.

🌸 Miette: The whisper learns how to travel.
`)
  assert.equal(structured.narrative.title, "Relation")
  assert.match(structured.narrative.mia_context ?? "", /Desired outcome/)

  const structureless = parsePerspectiveNarrative(
    "A perspective without headings remains worth carrying.",
  )
  assert.equal(structureless.narrative.title, "Miette perspective")
  assert.equal(structureless.narrative.mia_context, undefined)
  assert.match(structureless.diagnostics.join("\n"), /fallback title/)
})

test("bounds perspective Markdown at 64 KiB with an explicit diagnostic", () => {
  const markdown = `# 🌸 Miette's Perspective — Bounded\n\n${"🌸".repeat(40_000)}`
  const parsed = parsePerspectiveNarrative(markdown)

  assert.ok(
    Buffer.byteLength(parsed.narrative.body_markdown) <=
      MAX_PERSPECTIVE_BODY_BYTES,
  )
  assert.match(parsed.diagnostics.join("\n"), /truncated/)
  assert.doesNotMatch(parsed.narrative.body_markdown, /\uFFFD/)
})

test("zero episode relations are valid", () => {
  const fixture = makeFixture(
    "# 🌸 Miette's Perspective — Patient Relation\n\nNo episode yet.\n",
  )
  try {
    const projection = projectPerspectiveRecord(fixture.record, {
      source: SOURCE,
      now: () => NOW,
    })
    assert.deepEqual(projection.record.episodes, [])
    assert.deepEqual(
      normalizePerspectiveEpisodes([
        { path: "ep097" },
        { path: "ep097", number: 97 },
        { path: " " },
      ]),
      [{ path: "ep097", number: 97 }],
    )
  } finally {
    fs.rmSync(fixture.root, { recursive: true, force: true })
  }
})
