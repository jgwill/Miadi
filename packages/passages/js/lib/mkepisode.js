"use strict"

/**
 * mkepisode — create a minimal Chronicle episode vessel (rispecs/mkepisode.spec.md).
 *
 * Passages owns the authoring request (number, title, goal, references) and the
 * vessel manifest. Directory allocation, duplicate detection and collision
 * safety are consumed from @miadi/inquiry-weave (scaffoldEpisode/resolveEpisode)
 * — the one canonical Chronicle scaffold. Dependency direction is one-way:
 * passages imports inquiry-weave, never the reverse.
 *
 * A successful invocation creates one directory and one episode.yaml. It never
 * creates inquiry content, relations, lineage or narrative material.
 */

const path = require("node:path")
const { rm, rmdir, writeFile } = require("node:fs/promises")
const { pathToFileURL } = require("node:url")

const USAGE = `Usage: mkepisode -n <number> -t <title> -g <goal> -r <reference> [-r <reference> ...]

Flags:
  -n, --number <int>       required positive integer episode identity
  -t, --title <text>       required title; kebab-case is preserved as the slug,
                           anything else is normalized to a kebab-case slug
  -g, --goal <text>        required desired result the episode advances
  -r, --reference <text>   required, repeatable; ordered provenance locators
      --chronicle-root <dir>  explicit root (default: $MIADI_CHRONICLE_ROOT)
  -h, --help

Creates <root>/<UTC-date>-episode-<number>-<slug>/episode.yaml (status: vessel).
Never overwrites, merges into, or repairs an existing episode.
`

class MkepisodeUsageError extends Error {}
class MkepisodeError extends Error {}

function normalizeSlug(title) {
  return title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

const PLAIN_SCALAR = /^[A-Za-z][A-Za-z0-9 ._-]*$/
const YAML_RESERVED = /^(true|false|null|~|yes|no|on|off)$/i

function yamlScalar(value) {
  const text = String(value)
  if (PLAIN_SCALAR.test(text) && !YAML_RESERVED.test(text)) return text
  return `'${text.replace(/'/g, "''")}'`
}

function buildManifestYaml(vessel) {
  const lines = [
    `episode: ${vessel.number}`,
    `title: ${yamlScalar(vessel.title)}`,
    `slug: ${yamlScalar(vessel.slug)}`,
    `date: '${vessel.date}'`,
    "series: miadi-chronicle",
    "status: vessel",
    "type: chronicle-episode",
    `goal: ${yamlScalar(vessel.goal)}`,
    "references:",
    ...vessel.references.map((reference) => `  - ${yamlScalar(reference)}`),
  ]
  return `${lines.join("\n")}\n`
}

function parseArgs(argv) {
  const parsed = { references: [] }
  const valueOf = (index, flag) => {
    const value = argv[index + 1]
    if (value === undefined) throw new MkepisodeUsageError(`flag ${flag} requires a value`)
    return value
  }
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    switch (token) {
      case "-h":
      case "--help":
        parsed.help = true
        break
      case "-n":
      case "--number":
        parsed.number = valueOf(index, token)
        index += 1
        break
      case "-t":
      case "--title":
        parsed.title = valueOf(index, token)
        index += 1
        break
      case "-g":
      case "--goal":
        parsed.goal = valueOf(index, token)
        index += 1
        break
      case "-r":
      case "--reference":
        parsed.references.push(valueOf(index, token))
        index += 1
        break
      case "--chronicle-root":
        parsed.chronicleRoot = valueOf(index, token)
        index += 1
        break
      default:
        throw new MkepisodeUsageError(`unknown argument '${token}'`)
    }
  }
  return parsed
}

function validate(parsed) {
  if (parsed.number === undefined || !/^\d+$/.test(parsed.number) || Number(parsed.number) < 1) {
    throw new MkepisodeUsageError("-n/--number must be a positive integer")
  }
  const title = (parsed.title ?? "").trim()
  if (title === "") throw new MkepisodeUsageError("-t/--title must be non-empty")
  const goal = (parsed.goal ?? "").trim()
  if (goal === "") throw new MkepisodeUsageError("-g/--goal must be non-empty")
  const references = parsed.references.map((reference) => reference.trim())
  if (references.length === 0 || references.some((reference) => reference === "")) {
    throw new MkepisodeUsageError("-r/--reference is required (repeatable, non-empty)")
  }
  const slug = normalizeSlug(title)
  if (slug === "") throw new MkepisodeUsageError(`title '${title}' yields an empty slug`)
  return { number: Number(parsed.number), title, goal, references, slug }
}

/**
 * Load @miadi/inquiry-weave: the public package name first, then the workspace
 * sibling dist (repo-local development, where passages/js is not a pnpm member).
 */
async function loadInquiryWeave() {
  try {
    return await import("@miadi/inquiry-weave")
  } catch {
    const sibling = path.resolve(__dirname, "../../../inquiry-weave/dist/index.js")
    try {
      return await import(pathToFileURL(sibling).href)
    } catch (error) {
      throw new MkepisodeError(
        `cannot load @miadi/inquiry-weave (tried the package name and ${sibling}): ${error.message}`,
      )
    }
  }
}

async function runMkepisode(argv, options = {}) {
  const stdout = options.stdout ?? process.stdout
  const stderr = options.stderr ?? process.stderr
  const env = options.env ?? process.env
  const now = options.now ?? (() => new Date())
  const load = options.loadInquiryWeave ?? loadInquiryWeave
  try {
    const parsed = parseArgs(argv)
    if (parsed.help || argv.length === 0) {
      stdout.write(USAGE)
      return parsed.help ? 0 : 2
    }
    const vessel = validate(parsed)
    const weave = await load()
    const { chronicleRoot } = weave.resolveEnv({ chronicleRoot: parsed.chronicleRoot }, env)

    let numberTaken = false
    try {
      await weave.resolveEpisode(chronicleRoot, String(vessel.number))
      numberTaken = true
    } catch (error) {
      if (error instanceof weave.AmbiguousEpisodeError) numberTaken = true
      else if (error instanceof weave.EpisodeResolutionError) numberTaken = false
      else throw error
    }
    if (numberTaken) {
      throw new MkepisodeError(
        `episode number ${vessel.number} already resolves under ${chronicleRoot} — mkepisode never overwrites, merges or repairs`,
      )
    }

    const date = now().toISOString().slice(0, 10)
    const identity = await weave.scaffoldEpisode(chronicleRoot, {
      number: vessel.number,
      slug: vessel.slug,
      title: vessel.title,
      date,
    })
    try {
      // The vessel manifest (goal + references) is passages' authoring surface;
      // it replaces the scaffold's package-generated episode.yaml in the same
      // invocation. The vessel is one directory + one manifest, so the empty
      // inquiry/ stub is removed — inquiry-weave recreates it on first relate.
      await writeFile(
        path.join(identity.dir, "episode.yaml"),
        buildManifestYaml({ ...vessel, date }),
        "utf8",
      )
      await rmdir(path.join(identity.dir, "inquiry")).catch(() => {})
    } catch (error) {
      await rm(identity.dir, { recursive: true, force: true })
      throw error
    }

    stdout.write(
      [
        `created: ${identity.dir}`,
        `  episode: ${vessel.number}`,
        `  slug: ${vessel.slug}`,
        `  goal: ${vessel.goal}`,
        `  references: ${vessel.references.length}`,
        "",
      ].join("\n"),
    )
    return 0
  } catch (error) {
    if (error instanceof MkepisodeUsageError) {
      stderr.write(`mkepisode: ${error.message}\n${USAGE}`)
      return 2
    }
    stderr.write(`mkepisode: ${error.message}\n`)
    return 1
  }
}

module.exports = {
  runMkepisode,
  parseArgs,
  validate,
  normalizeSlug,
  buildManifestYaml,
  loadInquiryWeave,
  MkepisodeUsageError,
  MkepisodeError,
}
