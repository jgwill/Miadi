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
 *
 * Vessels visible at birth (jgwill/Miadi#490): when MW_API_URL is set or
 * --register is given, the vessel's episode card is registered into
 * medicine-wheel via inquiry-weave's registerEpisodeNode, and a truthful
 * receipt (.mw-registration.json) lands beside episode.yaml. Registration is
 * fail-open — vessel creation never fails because of it.
 */

const path = require("node:path")
const { rename, rm, rmdir, writeFile } = require("node:fs/promises")
const { pathToFileURL } = require("node:url")

const USAGE = `Usage: mkepisode -n <number> -t <title> -g <goal> -r <reference> [-r <reference> ...]

Flags:
  -n, --number <int>       required positive integer episode identity
  -t, --title <text>       required title; kebab-case is preserved as the slug,
                           anything else is normalized to a kebab-case slug
  -g, --goal <text>        required desired result the episode advances
  -r, --reference <text>   required, repeatable; ordered provenance locators
      --chronicle-root <dir>  explicit root (default: $MIADI_CHRONICLE_ROOT)
      --register [url]     register the episode card into medicine-wheel; url
                           defaults to $MW_API_URL (no other default is assumed)
      --no-register        never register, even when MW_API_URL is set
      --ceremony <id>      bind an existing ceremony id to the vessel
      --open-ceremony [intention]
                           open a ceremony at birth (uses MW_API_URL target)
      --ceremony-direction <east|south|west|north>
                           direction used when opening a ceremony (default east)
  -h, --help

Creates <root>/<local-date>-episode-<number>-<slug>/episode.yaml (status: vessel).
Never overwrites, merges into, or repairs an existing episode.

Registration runs when MW_API_URL is set or --register is given, and writes a
truthful .mw-registration.json receipt (state registered | already-registered |
pending) beside episode.yaml. Vessel creation never fails because of it.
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
  return JSON.stringify(text)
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
    ...(vessel.medicineWheelCeremonyId
      ? [`medicine_wheel_ceremony_id: ${yamlScalar(vessel.medicineWheelCeremonyId)}`]
      : []),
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
      case "--register": {
        parsed.register = true
        const next = argv[index + 1]
        if (next !== undefined && !next.startsWith("-")) {
          parsed.registerUrl = next
          index += 1
        }
        break
      }
      case "--no-register":
        parsed.noRegister = true
        break
      case "--ceremony":
        parsed.ceremonyId = valueOf(index, token)
        index += 1
        break
      case "--open-ceremony": {
        parsed.openCeremony = true
        const next = argv[index + 1]
        if (next !== undefined && !next.startsWith("-")) {
          parsed.ceremonyIntention = next
          index += 1
        }
        break
      }
      case "--ceremony-direction":
        parsed.ceremonyDirection = valueOf(index, token)
        index += 1
        break
      default:
        throw new MkepisodeUsageError(`unknown argument '${token}'`)
    }
  }
  return parsed
}

function validate(parsed) {
  const number = Number(parsed.number)
  if (
    parsed.number === undefined ||
    !/^\d+$/.test(parsed.number) ||
    !Number.isSafeInteger(number) ||
    number < 1
  ) {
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
  if (parsed.ceremonyId !== undefined && parsed.openCeremony) {
    throw new MkepisodeUsageError("--ceremony and --open-ceremony are mutually exclusive")
  }
  const ceremonyId = parsed.ceremonyId?.trim()
  if (parsed.ceremonyId !== undefined && ceremonyId === "") {
    throw new MkepisodeUsageError("--ceremony must be non-empty")
  }
  if (
    parsed.ceremonyDirection !== undefined &&
    !["east", "south", "west", "north"].includes(parsed.ceremonyDirection)
  ) {
    throw new MkepisodeUsageError("--ceremony-direction must be east, south, west, or north")
  }
  return { number, title, goal, references, slug }
}

function describeError(error) {
  return error instanceof Error ? error.message : String(error)
}

/** Local calendar date — an evening's episode belongs to that evening's date, not UTC's. */
function localDateStamp(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

const MW_RECEIPT_BASENAME = ".mw-registration.json"
const MW_CEREMONY_RECEIPT_BASENAME = ".mw-ceremony.json"

function findSourceIssue(references) {
  return references.find((reference) => /^[\w.-]+\/[\w.-]+#\d+$/.test(reference))
}

/**
 * Where (and whether) to register: --no-register always wins; --register uses
 * its explicit url, falling back to MW_API_URL; MW_API_URL alone also enables.
 * No other default url is ever assumed.
 */
function resolveRegistration(parsed, env) {
  if (parsed.noRegister) return { enabled: false }
  const envUrl =
    typeof env.MW_API_URL === "string" && env.MW_API_URL.trim() !== ""
      ? env.MW_API_URL.trim()
      : undefined
  if (parsed.register) {
    const url = parsed.registerUrl ?? envUrl
    if (url === undefined) {
      throw new MkepisodeUsageError(
        "--register needs a target: pass --register <url> or set MW_API_URL (no default is assumed)",
      )
    }
    return { enabled: true, url }
  }
  if (envUrl !== undefined) return { enabled: true, url: envUrl }
  return { enabled: false }
}

function resolveCeremony(parsed, env, registration) {
  const ceremonyId = parsed.ceremonyId?.trim()
  const envUrl =
    typeof env.MW_API_URL === "string" && env.MW_API_URL.trim() !== ""
      ? env.MW_API_URL.trim()
      : undefined
  if (parsed.openCeremony) {
    const url = registration.url ?? parsed.registerUrl ?? envUrl
    if (url === undefined) {
      throw new MkepisodeUsageError(
        "--open-ceremony needs MW_API_URL (or --register <url>) to reach medicine-wheel",
      )
    }
    return {
      id: undefined,
      open: true,
      intention: parsed.ceremonyIntention?.trim() || undefined,
      direction: parsed.ceremonyDirection ?? "east",
      url,
    }
  }
  return {
    id: ceremonyId,
    open: false,
    direction: parsed.ceremonyDirection ?? "east",
    url: registration.url ?? envUrl,
  }
}

/** Fail-open: always resolves to an outcome, so the vessel is never at risk. */
async function registerVesselNode(weave, url, vessel, identity) {
  const nodeId = `chronicle:${identity.name}`
  try {
    if (typeof weave.registerEpisodeNode !== "function") {
      return {
        state: "pending",
        node_id: nodeId,
        error: "loaded @miadi/inquiry-weave has no registerEpisodeNode — 0.3.0 or later is required",
      }
    }
    return await weave.registerEpisodeNode(url, {
      episodeName: identity.name,
      name: `Episode ${vessel.number} — ${vessel.title}`,
      description: vessel.goal,
      sourceIssue: findSourceIssue(vessel.references),
    })
  } catch (error) {
    return { state: "pending", node_id: nodeId, error: describeError(error) }
  }
}

async function openVesselCeremony(weave, ceremony) {
  if (typeof weave.openCeremony === "function") {
    try {
      return await weave.openCeremony(ceremony.url, {
        intention: ceremony.intention,
        direction: ceremony.direction,
      })
    } catch (error) {
      return {
        state: "pending",
        ceremony_id: `ceremony:pending:${Date.now()}`,
        error: `@miadi/inquiry-weave openCeremony failed: ${describeError(error)}`,
      }
    }
  }
  const mwApp = await loadMedicineWheelApp()
  if (typeof mwApp?.openCeremony === "function") {
    try {
      return await mwApp.openCeremony(ceremony.url, {
        intention: ceremony.intention,
        direction: ceremony.direction,
      })
    } catch (error) {
      return {
        state: "pending",
        ceremony_id: `ceremony:pending:${Date.now()}`,
        error: `@medicine-wheel/app openCeremony failed: ${describeError(error)}`,
      }
    }
  }
  return {
    state: "pending",
    ceremony_id: `ceremony:pending:${Date.now()}`,
    error: "loaded @miadi/inquiry-weave has no openCeremony (and @medicine-wheel/app has no openCeremony)",
  }
}

async function linkVesselCeremony(weave, ceremony, identity) {
  const edge_id = `episode-ceremony:chronicle:${identity.name}:${ceremony.id}`
  if (!ceremony.url) {
    return {
      state: "pending",
      edge_id,
      error: "MW_API_URL is not set; ceremony edge was not posted",
    }
  }
  if (typeof weave.linkCeremonyToEpisode === "function") {
    try {
      return await weave.linkCeremonyToEpisode(
        ceremony.url,
        `chronicle:${identity.name}`,
        ceremony.id,
      )
    } catch (error) {
      return {
        state: "pending",
        edge_id,
        error: `@miadi/inquiry-weave linkCeremonyToEpisode failed: ${describeError(error)}`,
      }
    }
  }
  const mwApp = await loadMedicineWheelApp()
  if (typeof mwApp?.linkCeremonyToEpisode === "function") {
    try {
      return await mwApp.linkCeremonyToEpisode(
        ceremony.url,
        `chronicle:${identity.name}`,
        ceremony.id,
      )
    } catch (error) {
      return {
        state: "pending",
        edge_id,
        error: `@medicine-wheel/app linkCeremonyToEpisode failed: ${describeError(error)}`,
      }
    }
  }
  return {
    state: "pending",
    edge_id,
    error: "loaded @miadi/inquiry-weave has no linkCeremonyToEpisode (and @medicine-wheel/app has no linkCeremonyToEpisode)",
  }
}

function isMissingInquiryWeavePackage(error) {
  return (
    error?.code === "ERR_MODULE_NOT_FOUND" &&
    /Cannot find package ['"]@miadi\/inquiry-weave['"]/.test(describeError(error))
  )
}

/**
 * Load @miadi/inquiry-weave: the public package name first, then the workspace
 * sibling dist (repo-local development, where passages/js is not a pnpm member).
 */
async function loadInquiryWeave(importModule = (specifier) => import(specifier)) {
  try {
    return await importModule("@miadi/inquiry-weave")
  } catch (error) {
    if (!isMissingInquiryWeavePackage(error)) {
      throw new MkepisodeError(
        `cannot load @miadi/inquiry-weave: ${describeError(error)}`,
      )
    }
    const sibling = path.resolve(__dirname, "../../../inquiry-weave/dist/index.js")
    try {
      return await importModule(pathToFileURL(sibling).href)
    } catch (error) {
      throw new MkepisodeError(
        `cannot load @miadi/inquiry-weave (tried the package name and ${sibling}): ${describeError(error)}`,
      )
    }
  }
}

async function loadMedicineWheelApp(importModule = (specifier) => import(specifier)) {
  try {
    return await importModule("@medicine-wheel/app")
  } catch {
    return null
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
    const registration = resolveRegistration(parsed, env)
    const ceremony = resolveCeremony(parsed, env, registration)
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

    const date = localDateStamp(now())
    const identity = await weave.scaffoldEpisode(chronicleRoot, {
      number: vessel.number,
      slug: vessel.slug,
      title: vessel.title,
      date,
    })

    let ceremonyOutcome = null
    let ceremonyId = ceremony.id
    if (ceremony.open) {
      ceremonyOutcome = await openVesselCeremony(weave, ceremony)
      ceremonyId = ceremonyOutcome.ceremony_id
    }

    try {
      // The vessel manifest (goal + references) is passages' authoring surface;
      // it replaces the scaffold's package-generated episode.yaml in the same
      // invocation. The vessel is one directory + one manifest, so the empty
      // inquiry/ stub is removed — inquiry-weave recreates it on first relate.
      const manifestPath = path.join(identity.dir, "episode.yaml")
      const temporaryManifestPath = path.join(
        identity.dir,
        `.episode.yaml.mkepisode-${process.pid}`,
      )
      await writeFile(
        temporaryManifestPath,
        buildManifestYaml({ ...vessel, date, medicineWheelCeremonyId: ceremonyId }),
        { encoding: "utf8", flag: "wx" },
      )
      await rename(temporaryManifestPath, manifestPath)
      await rmdir(path.join(identity.dir, "inquiry"))
    } catch (error) {
      try {
        await rm(identity.dir, { recursive: true, force: true })
      } catch (cleanupError) {
        throw new MkepisodeError(
          `episode vessel creation failed: ${describeError(error)}; rollback failed: ${describeError(cleanupError)}`,
        )
      }
      throw error
    }

    const lines = [
      `created: ${identity.dir}`,
      `  episode: ${vessel.number}`,
      `  slug: ${vessel.slug}`,
      `  goal: ${vessel.goal}`,
      `  references: ${vessel.references.length}`,
    ]

    if (registration.enabled) {
      const outcome = await registerVesselNode(weave, registration.url, vessel, identity)
      const receipt = {
        state: outcome.state,
        node_id: outcome.node_id,
        timestamp: now().toISOString(),
        url: registration.url,
      }
      if (outcome.error) receipt.error = outcome.error
      try {
        await writeFile(
          path.join(identity.dir, MW_RECEIPT_BASENAME),
          `${JSON.stringify(receipt, null, 2)}\n`,
          "utf8",
        )
      } catch (error) {
        stderr.write(`mkepisode: could not write ${MW_RECEIPT_BASENAME}: ${describeError(error)}\n`)
      }
      if (outcome.error) {
        stderr.write(`mkepisode: registration ${outcome.state} — ${outcome.error}\n`)
      }
      lines.push(`  registration: ${outcome.state} ${outcome.node_id}`)
    }

    if (ceremonyId) {
      const linkOutcome = await linkVesselCeremony(weave, { ...ceremony, id: ceremonyId }, identity)
      const ceremonyReceipt = {
        state: linkOutcome.state,
        ceremony_id: ceremonyId,
        edge_id: linkOutcome.edge_id,
        timestamp: now().toISOString(),
        url: ceremony.url,
        event: ceremony.open ? "mw_ceremony_open" : "mkepisode --ceremony",
        lifecycle_state: ceremony.open ? "ceremony_opened" : "vessel_created",
      }
      if (ceremony.open) ceremonyReceipt.open = ceremonyOutcome
      if (linkOutcome.error) ceremonyReceipt.error = linkOutcome.error
      try {
        await writeFile(
          path.join(identity.dir, MW_CEREMONY_RECEIPT_BASENAME),
          `${JSON.stringify(ceremonyReceipt, null, 2)}\n`,
          "utf8",
        )
      } catch (error) {
        stderr.write(
          `mkepisode: could not write ${MW_CEREMONY_RECEIPT_BASENAME}: ${describeError(error)}\n`,
        )
      }
      if (ceremony.open && ceremonyOutcome?.error) {
        stderr.write(`mkepisode: ceremony ${ceremonyOutcome.state} — ${ceremonyOutcome.error}\n`)
      }
      if (linkOutcome.error) {
        stderr.write(`mkepisode: ceremony link ${linkOutcome.state} — ${linkOutcome.error}\n`)
      }
      lines.push(`  ceremony: ${linkOutcome.state} ${ceremonyId}`)
    }

    stdout.write([...lines, ""].join("\n"))
    return 0
  } catch (error) {
    if (error instanceof MkepisodeUsageError) {
      stderr.write(`mkepisode: ${error.message}\n${USAGE}`)
      return 2
    }
    stderr.write(`mkepisode: ${describeError(error)}\n`)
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
  isMissingInquiryWeavePackage,
  localDateStamp,
  resolveRegistration,
  resolveCeremony,
  findSourceIssue,
  MW_RECEIPT_BASENAME,
  MW_CEREMONY_RECEIPT_BASENAME,
  MkepisodeUsageError,
  MkepisodeError,
}
