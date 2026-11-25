#!/usr/bin/env node
/**
 * clip-prompt.mjs — read a production workspace (miadi.production-workspace.v1) and print what a
 * clip needs: the list of segments and shots, one shot's prompt text as the media generation door
 * composes it (does, why, says as paragraphs), or the JSON body of POST /api/media-generation/jobs.
 *
 * It sends nothing. A generation is paid and is started by a person, through /shoot/<episode> or
 * with the printed body and their own token (jgwill/Miadi#1034, jgwill/Miadi#1036).
 *
 *   node scripts/media-generation/clip-prompt.mjs list <workspace.json>
 *   node scripts/media-generation/clip-prompt.mjs show <workspace.json> 2D/A [--version 1]
 *   node scripts/media-generation/clip-prompt.mjs job  <workspace.json> 2D/A --model veo-3.1-generate-001 \
 *        --by "Guillaume" [--completion polling|webhook] [--param duration_secs=8]... [--version 1]
 *
 * Exit: 0 printed · 2 usage · 3 the file or the shot is not what the door accepts.
 */

import fs from "node:fs"

const SCHEMA = "miadi.production-workspace.v1"
const SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/
const SHOT = /^[A-Z]{1,2}$/
const USAGE = `usage: clip-prompt.mjs list <workspace.json>
       clip-prompt.mjs show <workspace.json> <segment>/<shot> [--version N]
       clip-prompt.mjs job  <workspace.json> <segment>/<shot> --model <id> --by <name>
                            [--completion polling|webhook] [--param name=value]... [--version N]`

const fail = (code, message) => {
  process.stderr.write(`${message}\n`)
  process.exit(code)
}
const text = (value) => (typeof value === "string" && value.trim() ? value.trim() : undefined)

/** The text the door sends for a version: its `text`, or does, why and says as paragraphs (lib/production-workspace.ts). */
export function composePromptText(version) {
  if (typeof version.text === "string" && version.text.length > 0) return version.text
  return [text(version.does), text(version.why), text(version.says)].filter(Boolean).join("\n\n")
}

function readWorkspace(file) {
  let raw
  try {
    raw = JSON.parse(fs.readFileSync(file, "utf8"))
  } catch (error) {
    fail(3, `${file}: ${error.message}`)
  }
  if (raw?.schema !== SCHEMA) fail(3, `${file}: schema is ${SCHEMA}`)
  if (!Array.isArray(raw.segments)) fail(3, `${file}: segments is a list`)
  return raw
}

function findVersion(workspace, ref, wanted) {
  const [segmentId, shot = "A"] = ref.split("/")
  if (!SEGMENT.test(segmentId ?? "") || !SHOT.test(shot)) fail(3, `${ref}: write <segment>/<shot>, such as 2D/A`)
  const segment = workspace.segments.find((s) => String(s.segment_id ?? s.number) === segmentId)
  if (!segment) fail(3, `${ref}: no segment ${segmentId}. Segments: ${workspace.segments.map((s) => s.segment_id ?? s.number).join(", ")}`)
  const prompt = (segment.prompts ?? []).find((p) => (p.shot ?? "A") === shot)
  if (!prompt) fail(3, `${ref}: segment ${segmentId} has no shot ${shot}. Shots: ${(segment.prompts ?? []).map((p) => p.shot ?? "A").join(", ") || "none"}`)
  const versions = [...(prompt.versions ?? [])].sort((a, b) => a.version - b.version)
  if (!versions.length) fail(3, `${ref}: no version is written`)
  const version = wanted === undefined ? versions.filter((v) => v.superseded !== true).at(-1) ?? versions.at(-1) : versions.find((v) => v.version === wanted)
  if (!version) fail(3, `${ref}: no version ${wanted}. Versions: ${versions.map((v) => v.version).join(", ")}`)
  if (!composePromptText(version)) fail(3, `${ref} v${version.version}: a version needs text, or does, why and says`)
  return { segment, shot, version }
}

function parseOptions(args) {
  const options = { params: {} }
  for (let i = 0; i < args.length; i++) {
    const name = args[i]
    const value = args[i + 1]
    if (!["--version", "--model", "--by", "--completion", "--param"].includes(name)) fail(2, `${name}: not an option\n${USAGE}`)
    if (value === undefined) fail(2, `${name} takes a value\n${USAGE}`)
    i++
    if (name === "--version") {
      options.version = Number.parseInt(value, 10)
      if (!Number.isInteger(options.version) || options.version < 1) fail(2, "--version is an integer from 1")
    } else if (name === "--param") {
      const at = value.indexOf("=")
      if (at < 1) fail(2, "--param is name=value")
      const raw = value.slice(at + 1)
      options.params[value.slice(0, at)] = /^-?\d+(\.\d+)?$/.test(raw) ? Number(raw) : raw === "true" ? true : raw === "false" ? false : raw
    } else {
      options[name.slice(2)] = value
    }
  }
  return options
}

function main(argv) {
  const [command, file, ref, ...rest] = argv
  if (!command || command === "-h" || command === "--help") {
    process.stdout.write(`${USAGE}\n`)
    return 0
  }
  if (!["list", "show", "job"].includes(command) || !file) fail(2, USAGE)
  const workspace = readWorkspace(file)

  if (command === "list") {
    const segments = [...workspace.segments].sort((a, b) => (a.film_order ?? 0) - (b.film_order ?? 0))
    for (const s of segments) {
      const shots = (s.prompts ?? []).map((p) => `${p.shot ?? "A"} v${Math.max(0, ...(p.versions ?? []).map((v) => v.version))}`).join(", ")
      process.stdout.write(`${String(s.segment_id ?? s.number).padEnd(4)} ${String(s.status ?? "unknown").padEnd(14)} ${s.title}  [${shots || "no prompt"}]\n`)
    }
    return 0
  }

  if (!ref) fail(2, USAGE)
  const options = parseOptions(rest)
  const { segment, shot, version } = findVersion(workspace, ref, options.version)

  if (command === "show") {
    process.stdout.write(`${composePromptText(version)}\n`)
    return 0
  }

  if (!options.model) fail(2, `job needs --model, as the provider names it\n${USAGE}`)
  if (!options.by) fail(2, `job needs --by: who acts\n${USAGE}`)
  if (options.completion && !["polling", "webhook"].includes(options.completion)) fail(2, "--completion is polling or webhook")
  const body = {
    episode: workspace.episode?.number,
    segment: String(segment.segment_id ?? segment.number),
    shot,
    kind: "video",
    model: options.model,
    ...(Object.keys(options.params).length ? { parameters: options.params } : {}),
    prompt: {
      version: version.version,
      ...(version.revision_of ? { revision_of: version.revision_of } : {}),
      ...(text(version.does) ? { does: version.does } : {}),
      ...(text(version.why) ? { why: version.why } : {}),
      ...(text(version.says) ? { says: version.says } : {}),
      ...(typeof version.text === "string" && version.text.length > 0 ? { text: version.text } : {}),
      ...(text(version.reason) ? { reason: version.reason } : {}),
    },
    completion: options.completion ?? "polling",
    by: options.by,
  }
  process.stdout.write(`${JSON.stringify(body, null, 2)}\n`)
  return 0
}

if (import.meta.url === `file://${process.argv[1]}`) process.exit(main(process.argv.slice(2)))
