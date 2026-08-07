"use strict"

/**
 * vessel.js — read a Chronicle episode vessel as an addressable set of units.
 *
 * This is the READ half of the episode→passages derivation
 * (rispecs/episode-to-passages.contract.md). It answers one question per file:
 * *what kind of unit is this, and what hash did the tool that wrote it record?*
 *
 * It NEVER hashes anything. Provenance is copied from the vessel's own records
 * (inquiry/weave.yaml `last_sync.tree_sha256`, `*audio-manifest.json` `sha256`)
 * or reported absent. A hash computed here would be a claim about the present,
 * not a record of what the book was derived from.
 *
 * The chronicle is canonical and READ-ONLY: nothing in this file writes.
 */

const path = require("node:path")
const { readdir, readFile, stat } = require("node:fs/promises")

/* ------------------------------------------------------------------ YAML */

const KEY_RE = /^([A-Za-z_][A-Za-z0-9_.-]*):(?:[ \t]+(.*))?$/

function significantLines(text) {
  const out = []
  for (const raw of text.split(/\r?\n/)) {
    if (raw.trim() === "" || /^\s*#/.test(raw)) continue
    out.push({ indent: raw.length - raw.replace(/^[ ]+/, "").length, text: raw.trimEnd().trim() })
  }
  return out
}

function coerceScalar(text) {
  if (text === "" || text === "~" || text === "null") return null
  if (text === "true") return true
  if (text === "false") return false
  if (/^-?\d+$/.test(text)) {
    // A hex digest that happens to be all digits is a string, not an integer:
    // coercing it silently rewrites a provenance hash.
    const number = Number(text)
    if (Number.isSafeInteger(number) && String(number) === text) return number
    return text
  }
  return text
}

function unquote(text, quote, diagnostics) {
  const body = text.slice(1, text.length - 1)
  if (quote === '"') {
    try {
      return JSON.parse(text)
    } catch {
      diagnostics.push(`double-quoted scalar is not JSON-decodable, taken literally: ${text.slice(0, 60)}…`)
      return body
    }
  }
  return body.replace(/''/g, "'")
}

/**
 * A deliberately small YAML reader for the two vessel shapes this package
 * reads (episode.yaml, inquiry/weave.yaml). It is not a YAML implementation.
 *
 * It exists for one reason a full parser cannot serve: ep311's episode.yaml
 * carries a top-level key (`medicine_wheel_ceremony_id`) stranded *inside* an
 * unterminated multi-line quoted scalar. A conforming parser folds that key
 * into the goal string and the field disappears silently. This reader lifts it
 * back out and records a diagnostic, so a defect in the vessel is reported
 * rather than absorbed.
 */
function parseYamlLite(text) {
  const lines = significantLines(text)
  const diagnostics = []
  const recovered = []

  function foldQuoted(startIndex, first, quote, indent) {
    let buffer = first
    let index = startIndex + 1
    let closed = false
    while (index < lines.length) {
      const line = lines[index]
      const match = KEY_RE.exec(line.text)
      if (line.indent <= indent && match && !line.text.startsWith("- ")) {
        recovered.push({ key: match[1], value: match[2] ?? "", indent: line.indent })
        diagnostics.push(
          `key '${match[1]}' was found inside an unterminated quoted scalar and lifted out ` +
            `(the vessel's YAML is malformed at that line)`,
        )
        index += 1
        continue
      }
      buffer += ` ${line.text}`
      index += 1
      if (line.text.endsWith(quote)) {
        closed = true
        break
      }
    }
    if (!closed) diagnostics.push("a quoted scalar was never closed; taken to end of document")
    return [buffer, index]
  }

  function foldPlain(startIndex, first, indent) {
    let buffer = first
    let index = startIndex + 1
    while (index < lines.length) {
      const line = lines[index]
      if (line.indent <= indent) break
      if (line.text.startsWith("- ") || KEY_RE.test(line.text)) break
      buffer += ` ${line.text}`
      index += 1
    }
    return [buffer, index]
  }

  /** Returns [value, nextIndex] for the scalar/nested value of a key line. */
  function readValue(index, inline, indent) {
    if (inline === undefined || inline === "") {
      const next = lines[index + 1]
      if (next && next.indent > indent) return parseNode(index + 1, next.indent)
      return [null, index + 1]
    }
    const quote = inline[0]
    if (quote === '"' || quote === "'") {
      const closedInline = inline.length > 1 && inline.endsWith(quote) && !inline.endsWith(`\\${quote}`)
      if (closedInline) return [unquote(inline, quote, diagnostics), index + 1]
      const [buffer, next] = foldQuoted(index, inline, quote, indent)
      const complete = buffer.endsWith(quote) ? buffer : `${buffer}${quote}`
      return [unquote(complete, quote, diagnostics), next]
    }
    const [buffer, next] = foldPlain(index, inline, indent)
    return [coerceScalar(buffer), next]
  }

  function parseMap(start, indent) {
    const map = {}
    let index = start
    while (index < lines.length) {
      const line = lines[index]
      if (line.indent < indent) break
      if (line.indent > indent) {
        diagnostics.push(`unexpected indentation at '${line.text.slice(0, 40)}'`)
        index += 1
        continue
      }
      if (line.text.startsWith("- ")) break
      const match = KEY_RE.exec(line.text)
      if (!match) {
        diagnostics.push(`line is neither a key nor a sequence item: '${line.text.slice(0, 40)}'`)
        index += 1
        continue
      }
      const [value, next] = readValue(index, match[2], indent)
      map[match[1]] = value
      index = next
    }
    return [map, index]
  }

  function parseSeq(start, indent) {
    const seq = []
    let index = start
    while (index < lines.length) {
      const line = lines[index]
      if (line.indent !== indent || !line.text.startsWith("- ")) break
      const rest = line.text.slice(2).trim()
      const match = KEY_RE.exec(rest)
      if (match) {
        // A mapping whose first key shares the dash's line.
        const itemIndent = indent + 2
        const [value, next] = readValue(index, match[2], itemIndent)
        const item = { [match[1]]: value }
        let cursor = next
        while (cursor < lines.length && lines[cursor].indent === itemIndent && !lines[cursor].text.startsWith("- ")) {
          const keyMatch = KEY_RE.exec(lines[cursor].text)
          if (!keyMatch) break
          const [inner, after] = readValue(cursor, keyMatch[2], itemIndent)
          item[keyMatch[1]] = inner
          cursor = after
        }
        seq.push(item)
        index = cursor
        continue
      }
      const quote = rest[0]
      if (quote === '"' || quote === "'") {
        seq.push(unquote(rest, quote, diagnostics))
      } else {
        seq.push(coerceScalar(rest))
      }
      index += 1
    }
    return [seq, index]
  }

  function parseNode(start, indent) {
    if (start >= lines.length) return [null, start]
    if (lines[start].text.startsWith("- ")) return parseSeq(start, indent)
    return parseMap(start, indent)
  }

  if (lines.length === 0) return { value: {}, diagnostics }
  const [value] = parseNode(0, lines[0].indent)
  for (const entry of recovered) {
    if (value && typeof value === "object" && !(entry.key in value)) {
      value[entry.key] = coerceScalar(entry.value)
    }
  }
  return { value: value ?? {}, diagnostics }
}

/* --------------------------------------------------------------- Markdown */

/** Split a narrative document into its `## ` sections, keeping the `# ` title. */
function splitMarkdownSections(text) {
  const lines = text.split(/\r?\n/)
  const sections = []
  let title
  let preamble = []
  let current = null
  for (const line of lines) {
    const h1 = /^#[ ]+(.+)$/.exec(line)
    const h2 = /^##[ ]+(.+)$/.exec(line)
    if (h2) {
      if (current) sections.push(current)
      current = { heading: h2[1].trim(), body: [] }
      continue
    }
    if (h1 && !current && title === undefined) {
      title = h1[1].trim()
      continue
    }
    if (current) current.body.push(line)
    else preamble.push(line)
  }
  if (current) sections.push(current)
  return {
    title,
    preamble: preamble.join("\n").trim(),
    sections: sections.map((section) => ({ heading: section.heading, body: section.body.join("\n").trim() })),
  }
}

/* ----------------------------------------------------------------- Vessel */

const RESERVED_DOCS = new Set([
  "source-ledger.md",
  "delivery-notes.md",
  "script.md",
  "README.md",
  "AGENTS.md",
  "CLAUDE.md",
])

const MW_RECEIPT = ".mw-registration.json"

async function readTextIfPresent(file) {
  try {
    return await readFile(file, "utf8")
  } catch (error) {
    if (error && error.code === "ENOENT") return undefined
    throw error
  }
}

async function readJsonIfPresent(file) {
  const text = await readTextIfPresent(file)
  if (text === undefined) return undefined
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

/** Trim the `-<yymmdd>-<uuid>` tail an inquiry artefact name carries. */
function shortArtefact(name) {
  return name.replace(/-\d{6}-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "")
}

/**
 * Read a vessel directory into its addressable units.
 *
 * Every returned unit carries `recordedHash` — copied from the vessel, or
 * undefined when the vessel records none for that unit. Undefined is a finding,
 * not an error: it is exactly the set of passages a reader cannot verify.
 */
async function readVessel(episodeDir) {
  const diagnostics = []
  const entries = await readdir(episodeDir, { withFileTypes: true })
  const topLevelFiles = entries.filter((entry) => entry.isFile()).map((entry) => entry.name)

  const manifestText = await readTextIfPresent(path.join(episodeDir, "episode.yaml"))
  if (manifestText === undefined) {
    throw new Error(`no episode.yaml under ${episodeDir} — this is not a chronicle vessel`)
  }
  const manifestParse = parseYamlLite(manifestText)
  const manifest = manifestParse.value
  for (const note of manifestParse.diagnostics) diagnostics.push(`episode.yaml: ${note}`)

  const weaveText = await readTextIfPresent(path.join(episodeDir, "inquiry", "weave.yaml"))
  let inquiries = []
  if (weaveText !== undefined) {
    const weaveParse = parseYamlLite(weaveText)
    for (const note of weaveParse.diagnostics) diagnostics.push(`inquiry/weave.yaml: ${note}`)
    const raw = Array.isArray(weaveParse.value.inquiries) ? weaveParse.value.inquiries : []
    inquiries = raw.map((entry) => ({
      artefact: entry.artefact,
      short: shortArtefact(String(entry.artefact ?? "")),
      issue: entry.issue,
      issueUrl: entry.issue_url,
      relatedAt: entry.related_at,
      recordedHash: entry.last_sync ? entry.last_sync.tree_sha256 : undefined,
      stampedFrom: "inquiry/weave.yaml inquiries[].last-sync.tree-sha256",
      fileCount: entry.last_sync ? entry.last_sync.file_count : undefined,
      bytesTotal: entry.last_sync ? entry.last_sync.bytes_total : undefined,
    }))
    for (const inquiry of inquiries) {
      if (!inquiry.recordedHash) {
        diagnostics.push(`inquiry '${inquiry.artefact}' has no last_sync.tree_sha256 — it cannot be stamped`)
      }
    }
  } else {
    diagnostics.push("no inquiry/weave.yaml — this vessel has no woven inquiries")
  }

  // Read each artefact's own markdown so an inquiry passage carries content,
  // not just a name. Missing artefact folders are recorded, never fabricated.
  for (const inquiry of inquiries) {
    const artefactDir = path.join(episodeDir, "inquiry", String(inquiry.artefact))
    try {
      const artefactEntries = await readdir(artefactDir, { withFileTypes: true })
      const markdown = artefactEntries
        .filter((entry) => entry.isFile() && entry.name.endsWith(".md") && entry.name !== "AGENTS.md")
        .map((entry) => entry.name)
        .sort()
      inquiry.documents = markdown
      if (markdown.length > 0) {
        const body = await readFile(path.join(artefactDir, markdown[0]), "utf8")
        inquiry.document = markdown[0]
        inquiry.content = splitMarkdownSections(body)
        inquiry.labelledFields = [...body.matchAll(/^\*\*(.+?):\*\*[ \t]*(.+)$/gm)].map((match) => ({
          label: match[1].trim(),
          value: match[2].trim(),
        }))
      }
    } catch {
      inquiry.documents = []
      diagnostics.push(`inquiry artefact directory not readable: ${artefactDir}`)
    }
  }

  // Audio: one unit per *audio-manifest.json, keyed by the manifest's own stem.
  const media = []
  for (const file of topLevelFiles.filter((name) => name.endsWith("audio-manifest.json")).sort()) {
    const manifestJson = await readJsonIfPresent(path.join(episodeDir, file))
    if (!manifestJson) {
      diagnostics.push(`${file} is not readable JSON`)
      continue
    }
    const stem = manifestJson.stem ?? file.replace(/\.?audio-manifest\.json$/, "")
    const audio = manifestJson.audio ?? {}
    media.push({
      stem,
      manifestFile: file,
      audioFile: manifestJson.canonical_audio ?? audio.path ?? `${stem}.mp3`,
      durationSeconds: audio.duration_seconds,
      sizeBytes: audio.size_bytes,
      recordedHash: audio.sha256,
      stampedFrom: `${file} audio.sha256`,
      transcriptPath: manifestJson.transcript ? manifestJson.transcript.path : undefined,
      transcriptHash: manifestJson.transcript ? manifestJson.transcript.sha256 : undefined,
      verified: manifestJson.verified === true,
      provider: manifestJson.provider,
    })
    if (!audio.sha256) diagnostics.push(`${file} records no audio.sha256 — its passage cannot be stamped`)
  }
  const mediaStems = new Set(media.map((entry) => entry.stem))

  // Narrative documents: a top-level .md that is neither a reserved ledger nor
  // a role file belonging to a media stem.
  const documents = []
  for (const file of topLevelFiles.filter((name) => name.endsWith(".md")).sort()) {
    if (RESERVED_DOCS.has(file)) continue
    if ([...mediaStems].some((stem) => file.startsWith(`${stem}.`))) continue
    const body = await readFile(path.join(episodeDir, file), "utf8")
    documents.push({ file, ...splitMarkdownSections(body) })
  }
  if (documents.length === 0) diagnostics.push("no narrative document found at the vessel top level")

  // Exits: episode.yaml lineage.relates_to, verbatim.
  const relatesTo = manifest.lineage && Array.isArray(manifest.lineage.relates_to) ? manifest.lineage.relates_to : []
  const exits = relatesTo.map((entry) => ({
    episode: entry.episode,
    path: entry.path,
    relation: entry.relation,
  }))

  const registration = await readJsonIfPresent(path.join(episodeDir, MW_RECEIPT))
  if (!registration) diagnostics.push(`no ${MW_RECEIPT} — this episode is unregistered, therefore unmeasurable`)

  const ledger = await readTextIfPresent(path.join(episodeDir, "source-ledger.md"))
  const deliveryNotes = await readTextIfPresent(path.join(episodeDir, "delivery-notes.md"))

  const images = []
  try {
    const imageEntries = await readdir(path.join(episodeDir, "images"), { withFileTypes: true })
    for (const entry of imageEntries) if (entry.isFile()) images.push(entry.name)
    images.sort()
  } catch {
    /* an episode without images is normal */
  }

  let fileCount = 0
  const walk = async (dir) => {
    const found = await readdir(dir, { withFileTypes: true })
    for (const entry of found) {
      if (entry.isDirectory()) await walk(path.join(dir, entry.name))
      else fileCount += 1
    }
  }
  await walk(episodeDir)

  return {
    dir: episodeDir,
    name: path.basename(episodeDir),
    manifest,
    number: manifest.episode,
    title: manifest.title,
    slug: manifest.slug,
    date: manifest.date,
    goal: manifest.goal,
    references: Array.isArray(manifest.references) ? manifest.references : [],
    ceremonyId: manifest.medicine_wheel_ceremony_id,
    inquiries,
    media,
    documents,
    exits,
    registration,
    ledger,
    deliveryNotes,
    images,
    fileCount,
    diagnostics,
  }
}

async function isDirectory(target) {
  try {
    return (await stat(target)).isDirectory()
  } catch {
    return false
  }
}

module.exports = {
  parseYamlLite,
  splitMarkdownSections,
  shortArtefact,
  readVessel,
  isDirectory,
  RESERVED_DOCS,
}
