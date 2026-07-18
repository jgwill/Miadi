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
 *
 * Vessels remembered at birth (jgwill/Miadi#501 context): when HONCHO_URL is
 * set or --register-honcho is given, the vessel is registered into the Honcho
 * chronicle registry (workspace $HONCHO_WORKSPACE_ID, session
 * chronicle-registry, peer miadi-chronicle) so agents can census episode
 * numbers before acting. Same fail-open discipline; a truthful
 * .honcho-registration.json receipt lands beside episode.yaml. The atomic
 * number claim stays git-side — this records knowing, not the claim.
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
      --register-honcho [url]  register the vessel into the Honcho chronicle
                           registry; url defaults to $HONCHO_URL
      --no-register-honcho never register into Honcho, even when HONCHO_URL is set
  -h, --help

Creates <root>/<local-date>-episode-<number>-<slug>/episode.yaml (status: vessel).
Never overwrites, merges into, or repairs an existing episode.

Registration runs when MW_API_URL is set or --register is given, and writes a
truthful .mw-registration.json receipt (state registered | already-registered |
pending) beside episode.yaml. Honcho registration runs when HONCHO_URL is set
or --register-honcho is given, and writes .honcho-registration.json with the
same truthful states. Vessel creation never fails because of either.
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
      case "--register-honcho": {
        parsed.registerHoncho = true
        const next = argv[index + 1]
        if (next !== undefined && !next.startsWith("-")) {
          parsed.registerHonchoUrl = next
          index += 1
        }
        break
      }
      case "--no-register-honcho":
        parsed.noRegisterHoncho = true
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
const HONCHO_RECEIPT_BASENAME = ".honcho-registration.json"
const HONCHO_CHRONICLE_PEER = "miadi-chronicle"
const HONCHO_CHRONICLE_SESSION = "chronicle-registry"
const HONCHO_FETCH_TIMEOUT_MS = 4000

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

/**
 * Where (and whether) to register into Honcho — same shape as
 * resolveRegistration: --no-register-honcho always wins; --register-honcho
 * uses its explicit url, falling back to HONCHO_URL; HONCHO_URL alone also
 * enables. No other default url is ever assumed.
 */
function resolveHonchoRegistration(parsed, env) {
  if (parsed.noRegisterHoncho) return { enabled: false }
  const envUrl =
    typeof env.HONCHO_URL === "string" && env.HONCHO_URL.trim() !== ""
      ? env.HONCHO_URL.trim()
      : undefined
  if (parsed.registerHoncho) {
    const url = parsed.registerHonchoUrl ?? envUrl
    if (url === undefined) {
      throw new MkepisodeUsageError(
        "--register-honcho needs a target: pass --register-honcho <url> or set HONCHO_URL (no default is assumed)",
      )
    }
    return { enabled: true, url }
  }
  if (envUrl !== undefined) return { enabled: true, url: envUrl }
  return { enabled: false }
}

/**
 * Fail-open Honcho chronicle registration: get-or-create the workspace, the
 * miadi-chronicle peer (never observed — the registry is exact, not derived)
 * and the chronicle-registry session, then record the vessel as one message.
 * Idempotent on (episode, dir). Always resolves to a truthful outcome.
 */
async function registerVesselHoncho(config, vessel, identity, env, fetchImpl = fetch) {
  const workspace = (env.HONCHO_WORKSPACE_ID ?? "miadi").trim() || "miadi"
  const base = config.url.replace(/\/+$/, "")
  const headers = { "Content-Type": "application/json" }
  if (typeof env.HONCHO_API_KEY === "string" && env.HONCHO_API_KEY.trim() !== "") {
    headers.Authorization = `Bearer ${env.HONCHO_API_KEY.trim()}`
  }
  const post = async (pathname, body) => {
    const response = await fetchImpl(`${base}${pathname}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(HONCHO_FETCH_TIMEOUT_MS),
    })
    if (!response.ok) {
      throw new Error(`POST ${pathname} -> HTTP ${response.status}`)
    }
    return response.json()
  }

  try {
    await post("/v3/workspaces", { id: workspace })
    await post(`/v3/workspaces/${workspace}/peers`, {
      id: HONCHO_CHRONICLE_PEER,
      configuration: { observe_me: false },
    })
    await post(`/v3/workspaces/${workspace}/sessions`, {
      id: HONCHO_CHRONICLE_SESSION,
      peers: {
        [HONCHO_CHRONICLE_PEER]: { observe_me: false, observe_others: false },
      },
    })

    const messagesBase = `/v3/workspaces/${workspace}/sessions/${HONCHO_CHRONICLE_SESSION}/messages`
    const existing = await post(`${messagesBase}/list?size=1`, {
      filters: {
        metadata: {
          kind: "chronicle-episode",
          episode: vessel.number,
          dir: identity.name,
        },
      },
    })
    if (Array.isArray(existing?.items) && existing.items.length > 0) {
      return { state: "already-registered", workspace }
    }

    await post(messagesBase, {
      messages: [
        {
          peer_id: HONCHO_CHRONICLE_PEER,
          content: `Episode ${vessel.number} — ${vessel.title}\ngoal: ${vessel.goal}\ndir: ${identity.name}`,
          metadata: {
            kind: "chronicle-episode",
            episode: vessel.number,
            slug: vessel.slug,
            title: vessel.title,
            date: vessel.date ?? "",
            dir: identity.name,
            series: "miadi-chronicle",
            source: "mkepisode",
          },
        },
      ],
    })
    return { state: "registered", workspace }
  } catch (error) {
    return { state: "pending", workspace, error: describeError(error) }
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
    const honchoRegistration = resolveHonchoRegistration(parsed, env)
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
        buildManifestYaml({ ...vessel, date }),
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

    if (honchoRegistration.enabled) {
      const outcome = await registerVesselHoncho(
        honchoRegistration,
        { ...vessel, date },
        identity,
        env,
        options.fetch,
      )
      const receipt = {
        state: outcome.state,
        workspace: outcome.workspace,
        session_id: HONCHO_CHRONICLE_SESSION,
        timestamp: now().toISOString(),
        url: honchoRegistration.url,
      }
      if (outcome.error) receipt.error = outcome.error
      try {
        await writeFile(
          path.join(identity.dir, HONCHO_RECEIPT_BASENAME),
          `${JSON.stringify(receipt, null, 2)}\n`,
          "utf8",
        )
      } catch (error) {
        stderr.write(
          `mkepisode: could not write ${HONCHO_RECEIPT_BASENAME}: ${describeError(error)}\n`,
        )
      }
      if (outcome.error) {
        stderr.write(`mkepisode: honcho registration ${outcome.state} — ${outcome.error}\n`)
      }
      lines.push(`  honcho: ${outcome.state} ${outcome.workspace}/${HONCHO_CHRONICLE_SESSION}`)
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
  resolveHonchoRegistration,
  registerVesselHoncho,
  findSourceIssue,
  MW_RECEIPT_BASENAME,
  HONCHO_RECEIPT_BASENAME,
  MkepisodeUsageError,
  MkepisodeError,
}
