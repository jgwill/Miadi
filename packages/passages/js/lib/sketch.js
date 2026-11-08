"use strict"

/**
 * sketch — derive a Twee book from a Chronicle episode vessel.
 *
 * The contract is rispecs/episode-to-passages.contract.md. In one sentence:
 * **a passage is never invented, it is read.** Every emitted passage names the
 * vessel unit it came from and carries the hash the vessel already recorded for
 * that unit — copied, never computed. Where the vessel records no hash, the
 * stamp says so, because the set of unverifiable passages is a finding a reader
 * is owed rather than a detail to hide.
 *
 * This command emits `.twee` source and nothing else — no HTML, no render, no
 * writes outside `--out`. Building the `.html` belongs to the Twine repo's
 * `scripts/build-twine-html.py`; validation of the walk belongs to
 * `passages validate`. The chronicle is canonical and READ-ONLY.
 */

const path = require("node:path")
const { createHash } = require("node:crypto")
const { writeFile, mkdir } = require("node:fs/promises")

const { readVessel } = require("./vessel.js")
const { loadInquiryWeave } = require("./mkepisode.js")
const {
  UNSTAMPED,
  harloweSafeInline,
  passageName,
  renderPassage,
  scanHarloweCollisions,
} = require("./twee.js")

const USAGE = `Usage: passages sketch --episode <ref> [--chronicle-root <dir>] [--out <file>]

Reads a Chronicle episode vessel and emits Twee source derived from it.
Emits .twee ONLY — no HTML render, and no write outside --out.

Flags:
  -e, --episode <ref>       required; episode number, directory name, or path
      --chronicle-root <d>  explicit root (default: $MIADI_CHRONICLE_ROOT)
  -o, --out <file>          write the .twee here (default: stdout)
      --json                emit the derivation report as JSON instead of Twee
  -h, --help

Every emitted passage carries a passages-sketch stamp naming its source unit and
the hash the VESSEL recorded for it. Hashes are copied, never computed here.
Units the vessel records no hash for are stamped '${UNSTAMPED}' with a reason.
`

class SketchUsageError extends Error {}
class SketchError extends Error {}

const BOARD = "board"
const PROVENANCE = "provenance"

/**
 * A stable IFID for an episode's book: the same episode always sketches to the
 * same story identity, so a re-sketch updates a book rather than minting a
 * stranger. Derived, not random — randomness here is how two spellings of one
 * story end up on the shelf.
 */
function deriveIfid(number, slug) {
  const digest = createHash("sha1").update(`miadi-passages:episode:${number}:${slug}`).digest("hex")
  return [
    digest.slice(0, 8),
    digest.slice(8, 12),
    digest.slice(12, 16),
    digest.slice(16, 20),
    digest.slice(20, 32),
  ]
    .join("-")
    .toUpperCase()
}

function stampFor(unit, source, recordedHash, stampedFrom, reason) {
  if (recordedHash) {
    return {
      unit,
      source,
      "source-tree-sha256": recordedHash,
      "stamped-from": stampedFrom,
    }
  }
  return {
    unit,
    source,
    "source-tree-sha256": UNSTAMPED,
    "stamped-from": "none",
    reason: reason ?? "the-vessel-records-no-hash-for-this-unit",
  }
}

function backLink(label = "Back to the board") {
  return `[[${label}->${BOARD}]]`
}

/** Build the whole book from a vessel. Pure: no I/O, no clock, no randomness. */
function buildSketch(vessel) {
  const passages = []
  const records = []

  const title = vessel.title ?? vessel.name
  const slug = vessel.slug ?? passageName(title)
  const ifid = deriveIfid(vessel.number, slug)

  const push = (record) => {
    records.push(record)
    passages.push(renderPassage(record))
  }

  /* --------------------------------------------------------- inquiries */
  const inquiryRecords = vessel.inquiries.map((inquiry) => {
    const name = `inquiry-${passageName(inquiry.short || inquiry.artefact)}`
    const heading = inquiry.content && inquiry.content.title ? inquiry.content.title : inquiry.short
    const lines = [`## ${heading}`, ""]
    if (inquiry.issue) {
      lines.push(`Anchored to **${inquiry.issue}** — ${inquiry.issueUrl ?? "no url recorded"}`, "")
    }
    if (inquiry.labelledFields && inquiry.labelledFields.length > 0) {
      for (const field of inquiry.labelledFields) lines.push(`**${field.label}:** ${field.value}`)
      lines.push("")
    }
    if (inquiry.content) {
      for (const section of inquiry.content.sections) {
        lines.push(`### ${section.heading}`, "", section.body, "")
      }
      if (inquiry.content.sections.length === 0 && inquiry.content.preamble) {
        lines.push(inquiry.content.preamble, "")
      }
    } else {
      lines.push("*No artefact document was readable in the vessel for this inquiry.*", "")
    }
    lines.push("<hr>", backLink())
    return {
      name,
      kind: "inquiry",
      tags: ["sketch", "inquiry"],
      stamp: stampFor(
        "inquiry",
        `inquiry/weave.yaml#${inquiry.artefact}`,
        inquiry.recordedHash,
        "inquiry-weave-yaml-inquiries-last-sync-tree-sha256",
      ),
      body: lines.join("\n"),
      label: heading,
      issue: inquiry.issue,
    }
  })

  /* ------------------------------------------------------------- media */
  const mediaRecords = vessel.media.map((entry) => {
    const name = `media-${passageName(entry.stem)}`
    const route = `/chronicle/${vessel.name}/audio/${entry.audioFile}`
    const lines = [`## ${entry.stem.replace(/-/g, " ")}`, ""]
    const duration = typeof entry.durationSeconds === "number" ? `${entry.durationSeconds}s` : "duration not recorded"
    lines.push(
      `Recorded in the vessel as \`${entry.audioFile}\` — ${duration}${entry.provider ? `, provider ${entry.provider}` : ""}.`,
      "",
      `<audio controls preload="none" src="${route}"></audio>`,
      "",
    )
    if (entry.transcriptPath) {
      lines.push(
        `Transcript: \`${entry.transcriptPath}\`${entry.transcriptHash ? ` (sha256 ${entry.transcriptHash.slice(0, 12)}…)` : ""}`,
        "",
      )
    }
    lines.push(
      entry.verified
        ? "The vessel's manifest marks this recording **verified**."
        : "The vessel's manifest does **not** mark this recording verified.",
      "",
      "<hr>",
      backLink(),
    )
    return {
      name,
      kind: "media",
      tags: ["sketch", "media"],
      stamp: stampFor("media", entry.manifestFile, entry.recordedHash, `${entry.manifestFile}-audio-sha256`),
      body: lines.join("\n"),
      label: entry.stem,
    }
  })

  /* --------------------------------------------------------- documents */
  const documentRecords = []
  for (const document of vessel.documents) {
    for (const section of document.sections) {
      const name = `doc-${passageName(section.heading)}`
      const lines = [`## ${section.heading}`, "", section.body, "", "<hr>", backLink()]
      documentRecords.push({
        name,
        kind: "document",
        tags: ["sketch", "document"],
        stamp: stampFor(
          "document",
          `${document.file}#${passageName(section.heading)}`,
          undefined,
          undefined,
          "the-vessel-records-no-hash-for-its-narrative-documents",
        ),
        body: lines.join("\n"),
        label: section.heading,
      })
    }
  }

  /* ------------------------------------------------------------- exits */
  const exitRecords = vessel.exits.map((exit) => {
    const name = `exit-episode-${String(exit.episode).padStart(3, "0")}`
    const lines = [
      `## Exit — episode ${exit.episode}`,
      "",
      `\`${exit.path ?? "no path recorded"}\``,
      "",
      "> " + String(exit.relation ?? "no relation prose recorded").replace(/\n/g, " "),
      "",
      "*The direction a reader should enter this episode through is **not** recorded in",
      "`episode.yaml`. It is a human ruling; this passage carries the relation the author",
      "wrote and stops there.*",
      "",
      "<hr>",
      backLink(),
    ]
    return {
      name,
      kind: "exit",
      tags: ["sketch", "exit"],
      stamp: stampFor(
        "exit",
        `episode.yaml#lineage.relates-to.${exit.episode}`,
        undefined,
        undefined,
        "episode-yaml-records-no-hash-for-lineage",
      ),
      body: lines.join("\n"),
      label: `episode ${exit.episode}`,
    }
  })

  /* -------------------------------------------------------- provenance */
  const provenanceLines = ["## What proves any of this", ""]
  provenanceLines.push(
    `- **The vessel** — \`${vessel.name}\`, ${vessel.fileCount} files.`,
  )
  if (vessel.registration) {
    provenanceLines.push(
      `- **The wheel node** — \`${vessel.registration.node_id ?? "no node id"}\`, state \`${vessel.registration.state ?? "unknown"}\`, ${vessel.registration.timestamp ?? "no timestamp"}.`,
    )
  } else {
    provenanceLines.push("- **The wheel node** — none. This episode is unregistered, therefore unmeasurable.")
  }
  if (vessel.inquiries.length > 0) {
    provenanceLines.push(`- **The inquiries** — ${vessel.inquiries.length} woven vessels:`)
    for (const inquiry of vessel.inquiries) {
      provenanceLines.push(
        `  - \`${inquiry.short}\` — ${inquiry.issue ?? "no issue"} — tree sha256 \`${inquiry.recordedHash ?? UNSTAMPED}\``,
      )
    }
  }
  if (vessel.media.length > 0) {
    provenanceLines.push(`- **The recordings** — ${vessel.media.length}:`)
    for (const entry of vessel.media) {
      provenanceLines.push(`  - \`${entry.audioFile}\` — sha256 \`${entry.recordedHash ?? UNSTAMPED}\``)
    }
  }
  if (vessel.ledger) provenanceLines.push("- **The source ledger** — `source-ledger.md`, carried in the vessel.")
  provenanceLines.push("")
  const unstampedCount =
    documentRecords.length +
    exitRecords.length +
    1 +
    inquiryRecords.filter((record) => record.stamp["source-tree-sha256"] === UNSTAMPED).length +
    mediaRecords.filter((record) => record.stamp["source-tree-sha256"] === UNSTAMPED).length
  provenanceLines.push(
    "**And what is not proven, said plainly:** the vessel records a hash for its woven",
    "inquiries and for its recordings, and for nothing else. " +
      `${unstampedCount} of the passages in this book therefore carry no verifiable provenance —`,
    "their source can be named but not checked. Nothing here has been hashed by the book;",
    "every hash above was copied from the record the vessel already held.",
    "",
    "<hr>",
    backLink(),
  )

  /* -------------------------------------------------------------- board */
  const narrative = vessel.documents[0]
  const boardLines = [
    `<span class="eyebrow">Episode ${vessel.number} · ${vessel.date ?? "no date"} · ${vessel.manifest.series ?? "miadi-chronicle"}</span>`,
    "",
    `# ${title}`,
    "",
  ]
  if (vessel.goal) boardLines.push(`**The goal, from the vessel:** ${vessel.goal}`, "")
  if (vessel.ceremonyId) boardLines.push(`**Ceremony:** \`${vessel.ceremonyId}\``, "")
  if (narrative && narrative.preamble) boardLines.push(narrative.preamble, "")
  if (vessel.images.length > 0) {
    boardLines.push(`<img src="/chronicle/${vessel.name}/images/${vessel.images[0]}" alt="${harloweSafeInline(title)}">`, "")
  }
  boardLines.push("<hr>", "")
  if (inquiryRecords.length > 0) {
    boardLines.push("**The woven inquiries** — one passage each, anchored to a public issue:", "")
    for (const record of inquiryRecords) {
      boardLines.push(`[[${record.label}${record.issue ? ` · ${record.issue}` : ""}->${record.name}]]`)
    }
    boardLines.push("")
  }
  if (documentRecords.length > 0) {
    boardLines.push("**The vessel's own account** — its narrative document, section by section:", "")
    for (const record of documentRecords) boardLines.push(`[[${record.label}->${record.name}]]`)
    boardLines.push("")
  }
  if (mediaRecords.length > 0) {
    boardLines.push("**What this episode said out loud:**", "")
    for (const record of mediaRecords) boardLines.push(`[[${record.label}->${record.name}]]`)
    boardLines.push("")
  }
  if (exitRecords.length > 0) {
    boardLines.push("**The doors out** — declared in this episode's own lineage:", "")
    for (const record of exitRecords) boardLines.push(`[[${record.label}->${record.name}]]`)
    boardLines.push("")
  }
  boardLines.push("<hr>", `[[What proves any of this->${PROVENANCE}]]`)

  /* ------------------------------------------------------------ assemble */
  const storyData = {
    ifid,
    format: "Harlowe",
    "format-version": "3.3.9",
    start: BOARD,
    zoom: 1,
    "tag-colors": {
      inquiry: "green",
      media: "purple",
      document: "yellow",
      exit: "orange",
      provenance: "red",
    },
  }

  const header = [
    `:: StoryTitle\n${title}\n`,
    `:: StoryData\n${JSON.stringify(storyData, null, 2)}\n`,
  ]

  push({
    name: BOARD,
    kind: "board",
    tags: ["sketch", "board"],
    stamp: stampFor(
      "board",
      "episode.yaml",
      undefined,
      undefined,
      "episode-yaml-records-no-hash-for-itself",
    ),
    body: boardLines.join("\n"),
    label: title,
  })
  for (const record of inquiryRecords) push(record)
  for (const record of documentRecords) push(record)
  for (const record of mediaRecords) push(record)
  for (const record of exitRecords) push(record)
  push({
    name: PROVENANCE,
    kind: "provenance",
    tags: ["sketch", "provenance"],
    stamp: stampFor(
      "provenance",
      ".mw-registration.json",
      undefined,
      undefined,
      "a-registration-receipt-carries-no-tree-hash",
    ),
    body: provenanceLines.join("\n"),
    label: "Provenance",
  })

  const twee = `${header.join("\n")}\n${passages.join("\n")}`
  const collisions = scanHarloweCollisions(twee)

  return {
    twee,
    ifid,
    records: records.map((record) => ({
      name: record.name,
      kind: record.kind,
      source: record.stamp.source,
      hash: record.stamp["source-tree-sha256"],
      stampedFrom: record.stamp["stamped-from"],
    })),
    counts: records.reduce((totals, record) => {
      totals[record.kind] = (totals[record.kind] ?? 0) + 1
      return totals
    }, {}),
    stampedCount: records.filter((record) => record.stamp["source-tree-sha256"] !== UNSTAMPED).length,
    unstampedCount: records.filter((record) => record.stamp["source-tree-sha256"] === UNSTAMPED).length,
    collisions,
    diagnostics: vessel.diagnostics,
  }
}

/* ---------------------------------------------------------------- the CLI */

function parseArgs(argv) {
  const parsed = {}
  const valueOf = (index, flag) => {
    const value = argv[index + 1]
    if (value === undefined) throw new SketchUsageError(`flag ${flag} requires a value`)
    return value
  }
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    switch (token) {
      case "-h":
      case "--help":
        parsed.help = true
        break
      case "-e":
      case "--episode":
        parsed.episode = valueOf(index, token)
        index += 1
        break
      case "--chronicle-root":
        parsed.chronicleRoot = valueOf(index, token)
        index += 1
        break
      case "-o":
      case "--out":
        parsed.out = valueOf(index, token)
        index += 1
        break
      case "--json":
        parsed.json = true
        break
      default:
        throw new SketchUsageError(`unknown argument '${token}'`)
    }
  }
  return parsed
}

function describeError(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Resolve an episode reference through inquiry-weave — the one canonical resolver. */
async function resolveEpisodeDir(episode, chronicleRoot, env, load) {
  const weave = await load()
  const resolved = weave.resolveEnv({ chronicleRoot }, env)
  const identity = await weave.resolveEpisode(resolved.chronicleRoot, String(episode))
  return { dir: identity.dir, name: identity.name, chronicleRoot: resolved.chronicleRoot }
}

async function runSketch(argv, options = {}) {
  const stdout = options.stdout ?? process.stdout
  const stderr = options.stderr ?? process.stderr
  const env = options.env ?? process.env
  const load = options.loadInquiryWeave ?? loadInquiryWeave
  try {
    const parsed = parseArgs(argv)
    if (parsed.help || argv.length === 0) {
      stdout.write(USAGE)
      return parsed.help ? 0 : 2
    }
    if (parsed.episode === undefined || String(parsed.episode).trim() === "") {
      throw new SketchUsageError("-e/--episode is required")
    }
    const { dir } = await resolveEpisodeDir(parsed.episode, parsed.chronicleRoot, env, load)
    const vessel = await readVessel(dir)
    const sketch = buildSketch(vessel)

    for (const note of sketch.diagnostics) stderr.write(`sketch: vessel: ${note}\n`)
    if (sketch.collisions.length > 0) {
      stderr.write(
        `sketch: ${sketch.collisions.length} Harlowe markup collisions carried through verbatim from the vessel — a human resolves these before building:\n`,
      )
      for (const collision of sketch.collisions) {
        stderr.write(`sketch:   ${collision.kind}: ${collision.token}\n`)
      }
    }

    if (parsed.json) {
      const report = {
        episode: vessel.number,
        vessel: vessel.name,
        ifid: sketch.ifid,
        counts: sketch.counts,
        stamped: sketch.stampedCount,
        unstamped: sketch.unstampedCount,
        passages: sketch.records,
        collisions: sketch.collisions,
        diagnostics: sketch.diagnostics,
      }
      stdout.write(`${JSON.stringify(report, null, 2)}\n`)
      return 0
    }

    if (parsed.out) {
      const target = path.resolve(parsed.out)
      await mkdir(path.dirname(target), { recursive: true })
      await writeFile(target, sketch.twee, "utf8")
      stderr.write(
        `sketch: wrote ${target} — ${sketch.records.length} passages ` +
          `(${sketch.stampedCount} stamped, ${sketch.unstampedCount} unstamped)\n`,
      )
      return 0
    }

    stdout.write(sketch.twee)
    return 0
  } catch (error) {
    if (error instanceof SketchUsageError) {
      stderr.write(`sketch: ${error.message}\n${USAGE}`)
      return 2
    }
    stderr.write(`sketch: ${describeError(error)}\n`)
    return 1
  }
}

module.exports = {
  runSketch,
  buildSketch,
  deriveIfid,
  parseArgs,
  resolveEpisodeDir,
  USAGE,
  BOARD,
  PROVENANCE,
  SketchUsageError,
  SketchError,
}
