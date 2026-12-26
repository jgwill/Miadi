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
 * Vessels visible at birth (jgwill/Miadi#490): when a wheel url is set or
 * --register is given, the vessel's episode card is registered into
 * medicine-wheel via inquiry-weave's registerEpisodeNode, and a truthful
 * receipt (.mw-registration.json) lands beside episode.yaml. Registration is
 * fail-open — vessel creation never fails because of it.
 */

const path = require("node:path")
const { readdir, rename, rm, rmdir, writeFile } = require("node:fs/promises")
const { lstatSync } = require("node:fs")
const { pathToFileURL } = require("node:url")

const USAGE = `Usage: mkepisode -n <number> -t <title> -g <goal> -r <reference> [-r <reference> ...]

Flags:
  -n, --number <int>       required positive integer episode identity; a new one continues
                           the chronicle's sequence (the highest number below 999, plus one)
  --out-of-sequence        on the person's word: mint a number that does not continue it
  -t, --title <text>       required title; kebab-case is preserved as the slug,
                           anything else is normalized to a kebab-case slug
  -g, --goal <text>        required desired result the episode advances
  -r, --reference <text>   required, repeatable; ordered provenance locators
      --universe <name|id>  the universe it is made in (default: $MIADI_UNIVERSE, then the
                           folder one is in, then the only universe of this host). With
                           several and none named, nothing is written
      --series <id>        a series of that universe (default: the folder one is in, then
                           the only one it has)
      --chronicle-root <dir>  explicit root (default: the series' folder, which for the
                           Miadi Chronicle is $MIADI_CHRONICLE_ROOT)
      --adopt              give an existing MANIFEST-LESS episode directory its
                           episode.yaml in place; refuses when one is already there
      --status <text>      manifest status (default: vessel). An adopted directory
                           usually already holds finished work — say so here rather
                           than stamping it empty
      --audience <who>     who reads it: community (default: people signed in to
                           Miadi) or public (everyone), when a person asks for it
      --register [url]     register the episode card into medicine-wheel; url
                           defaults to $MIADI_CHRONICLE_MW_URL, then the legacy
                           $MW_API_URL_OVERRIDE / $MW_API_URL (no other default
                           is assumed)
      --no-register        never register, even when a wheel url is set
      --nearest            show the rule (a chapter or an episode?) and the episodes
                           nearest this title, goal and references; create nothing.
                           Run it before minting. -n is not needed
      --opened-as <branch> which branch of the rule holds: made_again, starts_from or
                           separate. It writes the lineage the branch calls for. A
                           chapter is refused: mkchapter opens one
      --of <episode>       the other episode, for made_again and starts_from
      --because <text>     why that branch holds, kept in episode.yaml
  -h, --help

Creates <root>/<local-date>-episode-<number>-<slug>/episode.yaml (status: vessel).
Never overwrites or merges into an episode that already has a manifest.

--adopt is the one repair path: a directory born by hand (mkdir, a clone, an
agent writing notes straight into the chronicle) resolves by number but carries
no episode.yaml. Lineage cannot be authored on it and /chronicle cannot render
it — both read the manifest. (The medicine wheel does NOT: it derives a card
from the directory name alone, so a manifest-less vessel can be registered and
look healthy while remaining unreadable to everything else.) Adoption writes the
missing manifest beside the existing content, keeping the directory's own date,
number and slug, and changes nothing that was already there.

Registration runs when a wheel url is set or --register is given, and writes a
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

/** Who reads an episode. The same words as inquiry-weave's EPISODE_AUDIENCE_READERS. */
const AUDIENCE_READERS = {
  community: "people signed in to Miadi",
  public: "everyone, without signing in",
}

/** In a universe for its members, `community` is the people with a place in it. */
function readBy(audience, place) {
  return audience === "community" && place.universe?.readers === "members" ? "the people with a place in this universe" : AUDIENCE_READERS[audience]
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
    `series: ${vessel.series ?? "miadi-chronicle"}`,
    `status: ${yamlScalar(vessel.status ?? "vessel")}`,
    `audience: ${vessel.audience ?? "community"}`,
    "type: chronicle-episode",
    `goal: ${yamlScalar(vessel.goal)}`,
    "references:",
    ...vessel.references.map((reference) => `  - ${yamlScalar(reference)}`),
  ]
  if (vessel.openedAs) {
    lines.push("opened_as:", `  branch: ${vessel.openedAs.branch}`)
    if (vessel.openedAs.of) lines.push(`  of: ${/^\d+$/.test(vessel.openedAs.of) ? Number(vessel.openedAs.of) : yamlScalar(vessel.openedAs.of)}`)
    // With another episode named, the lineage edge toward it carries these words.
    if (!vessel.openedAs.of) lines.push(`  reason: ${yamlScalar(vessel.openedAs.reason)}`)
  }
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
      case "--universe":
        parsed.universe = valueOf(index, token)
        index += 1
        break
      case "--series":
        parsed.series = valueOf(index, token)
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
      case "--adopt":
        parsed.adopt = true
        break
      case "--out-of-sequence":
        parsed.outOfSequence = true
        break
      case "--status":
        parsed.status = valueOf(index, token)
        index += 1
        break
      case "--audience":
        parsed.audience = valueOf(index, token)
        index += 1
        break
      case "--nearest":
        parsed.nearest = true
        break
      case "--opened-as":
        parsed.openedAs = valueOf(index, token)
        index += 1
        break
      case "--of":
        parsed.of = valueOf(index, token)
        index += 1
        break
      case "--because":
        parsed.because = valueOf(index, token)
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
  if (parsed.openedAs === undefined && (parsed.of !== undefined || parsed.because !== undefined)) {
    throw new MkepisodeUsageError("--of and --because go with --opened-as")
  }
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
  const status = (parsed.status ?? "vessel").trim()
  if (status === "") throw new MkepisodeUsageError("--status must be non-empty")
  const audience = parsed.audience ?? "community"
  if (!Object.hasOwn(AUDIENCE_READERS, audience)) throw new MkepisodeUsageError(`--audience must be community or public (got '${audience}')`)
  return { number, title, goal, references, slug, status, audience, adopt: parsed.adopt === true, outOfSequence: parsed.outOfSequence === true }
}

/**
 * Why a new episode's number does not continue the chronicle's sequence, or null when it does
 * (jgwill/Miadi#1083). The sequence is @miadi/inquiry-weave's (≥ 0.19.1): the highest number
 * below its ceiling (999), plus one. On 2026-11-22 an agent minted Episode 1004 while the
 * sequence stood at 579: a number at or above the ceiling, or one that skips past the next, is
 * refused unless the person asked for it (--out-of-sequence). A free number below the next
 * stays allowed, and an empty chronicle starts anywhere. An inquiry-weave without the sequence
 * leaves the check to the person, as before.
 */
async function outOfSequence(weave, chronicleRoot, number) {
  if (typeof weave.episodeSequence !== "function" || typeof weave.episodeNumbersOf !== "function") return null
  const sequence = weave.episodeSequence(weave.episodeNumbersOf(await readdir(chronicleRoot).catch(() => [])))
  const why =
    number >= sequence.ceiling
      ? `episode ${number} is at or above ${sequence.ceiling}, where the chronicle's sequence never continues`
      : sequence.end > 0 && number > sequence.next
        ? `episode ${number} skips past the sequence`
        : null
  return why && `${why}: under ${chronicleRoot} it ends at ${sequence.end}, so the next episode is ${sequence.next}. Mint ${sequence.next}, or pass --out-of-sequence on the person's word (jgwill/Miadi#1083)`
}

/** The rule and the episodes nearest this one, as lines. An inquiry-weave without them shows nothing. */
async function chapterOrEpisode(weave, chronicleRoot, vessel, exclude) {
  if (typeof weave.nearestEpisodes !== "function") {
    throw new MkepisodeError("the loaded @miadi/inquiry-weave has no nearestEpisodes — 0.22.0 or later is required")
  }
  return weave.chapterOrEpisodeLines(await weave.nearestEpisodes(chronicleRoot, { ...vessel, exclude }))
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

/**
 * `absent` | `present` | a reason we could not tell.
 *
 * existsSync answers false for a dangling symlink and for EACCES alike, so it
 * cannot separate "there is no manifest" from "there is one and I cannot see
 * it". lstat does not follow, so a symlink — live or dangling — reads as
 * something being there, which is the answer that keeps adoption honest.
 */
function manifestPresence(manifestPath) {
  try {
    lstatSync(manifestPath)
    return "present"
  } catch (error) {
    if (error?.code === "ENOENT") {
      // The entry is not there — but confirm the directory itself is readable,
      // or ENOENT is indistinguishable from a parent we cannot traverse.
      try {
        lstatSync(path.dirname(manifestPath))
        return "absent"
      } catch (parentError) {
        return `unreadable directory: ${describeError(parentError)}`
      }
    }
    return `unreadable: ${describeError(error)}`
  }
}

const EPISODE_NAME_DATE = /^(\d{4}-\d{2}-\d{2})-/

/** The date an episode directory already declares in its own name. */
function dateFromEpisodeName(name) {
  const match = EPISODE_NAME_DATE.exec(name)
  return match ? match[1] : undefined
}

function findSourceIssue(references) {
  return references.find((reference) => /^[\w.-]+\/[\w.-]+#\d+$/.test(reference))
}

/**
 * Where (and whether) to register: --no-register always wins; --register uses
 * its explicit url, falling back to the environment; the environment alone
 * also enables. No default url is ever assumed.
 *
 * `MIADI_CHRONICLE_MW_URL` is the wheel variable of record and is read FIRST;
 * `MW_API_URL_OVERRIDE` and `MW_API_URL` are legacy fallbacks only.
 */
const MW_URL_ENV_VARS = ["MIADI_CHRONICLE_MW_URL", "MW_API_URL_OVERRIDE", "MW_API_URL"]

function wheelUrlFromEnv(env) {
  for (const name of MW_URL_ENV_VARS) {
    const value = env[name]
    if (typeof value === "string" && value.trim() !== "") return value.trim()
  }
  return undefined
}

function resolveRegistration(parsed, env) {
  if (parsed.noRegister) return { enabled: false }
  const envUrl = wheelUrlFromEnv(env)
  if (parsed.register) {
    const url = parsed.registerUrl ?? envUrl
    if (url === undefined) {
      throw new MkepisodeUsageError(
        "--register needs a target: pass --register <url> or set MIADI_CHRONICLE_MW_URL (no default is assumed)",
      )
    }
    return { enabled: true, url }
  }
  if (envUrl !== undefined) return { enabled: true, url: envUrl }
  return { enabled: false }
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
    const vessel = validate(parsed.nearest ? { ...parsed, number: "1" } : parsed)
    const registration = resolveRegistration(parsed, env)
    const weave = await load()
    if ((parsed.universe !== undefined || parsed.series !== undefined) && typeof weave.resolveUniverse !== "function") {
      throw new MkepisodeError("the loaded @miadi/inquiry-weave knows one universe — --universe and --series need a later one")
    }
    const place = weave.resolveEnv(
      { chronicleRoot: parsed.chronicleRoot, universe: parsed.universe, series: parsed.series, cwd: options.cwd, write: !parsed.nearest },
      env,
    )
    const { chronicleRoot } = place
    vessel.series = place.series
    // Another universe's episode is never sent to the Chronicle's memory (jgwill/Miadi#1264).
    if (registration.enabled && weave.isMiadiChronicle && !weave.isMiadiChronicle(place)) {
      if (parsed.register) weave.refuseWithoutMemory(place, "--register")
      registration.enabled = false
    }
    if (parsed.nearest) {
      stdout.write([...(await chapterOrEpisode(weave, chronicleRoot, vessel)), ""].join("\n"))
      return 0
    }
    // Refuses a chapter, and an answer without its episode or its reason, before anything is written.
    if (parsed.openedAs !== undefined) {
      if (vessel.adopt) throw new MkepisodeUsageError("--opened-as answers for a new episode; an adopted folder takes its lineage from inquiry-weave lineage")
      vessel.openedAs = weave.parseBranchAnswer({ branch: parsed.openedAs, of: parsed.of, reason: parsed.because ?? "" })
      if (vessel.openedAs.of) vessel.other = await weave.resolveEpisode(chronicleRoot, vessel.openedAs.of)
    }

    let existing
    let ambiguous = false
    try {
      existing = await weave.resolveEpisode(chronicleRoot, String(vessel.number))
    } catch (error) {
      if (error instanceof weave.AmbiguousEpisodeError) ambiguous = true
      else if (error instanceof weave.EpisodeResolutionError) existing = undefined
      else throw error
    }
    // Ambiguity is never adoptable: several directories carry the number, so
    // there is no single vessel the manifest belongs to.
    if (ambiguous) {
      throw new MkepisodeError(
        `episode number ${vessel.number} is ambiguous under ${chronicleRoot} (duplicate directories) — resolve the duplication by hand first`,
      )
    }
    if (existing !== undefined && !vessel.adopt) {
      const presence = manifestPresence(path.join(existing.dir, "episode.yaml"))
      throw new MkepisodeError(
        `episode number ${vessel.number} already resolves under ${chronicleRoot} — mkepisode never overwrites or merges` +
          (presence === "absent"
            ? `; ${existing.name} has NO episode.yaml, so lineage cannot be authored on it and /chronicle cannot render it — re-run with --adopt to write the missing manifest in place`
            : ""),
      )
    }

    let identity
    let date
    let adopted = false
    if (existing !== undefined) {
      // Adoption: the directory is not ours. We add the manifest and keep the
      // directory's own identity — number, slug and date read off its name.
      adopted = true
      identity = existing
      const presence = manifestPresence(path.join(identity.dir, "episode.yaml"))
      if (presence !== "absent") {
        throw new MkepisodeError(
          presence === "present"
            ? `${path.join(identity.dir, "episode.yaml")} already exists — mkepisode never overwrites a manifest, --adopt only fills a missing one`
            : // A dangling symlink, or a directory we cannot read. existsSync
              // answers false for both, which would have let adoption replace a
              // manifest pointer with a file — the one thing this flag promises
              // never to do. An answer that cannot distinguish is refused.
              `cannot determine whether ${path.join(identity.dir, "episode.yaml")} exists (${presence}) — refusing rather than guessing; resolve it by hand`,
        )
      }
      // The date is in the directory's name. Taking today's instead would
      // silently rewrite a June episode as an August one — an invented fact
      // wearing the directory's authority. If the name does not carry one,
      // refuse: adoption preserves identity, it does not mint it.
      date = existing.date ?? dateFromEpisodeName(identity.name)
      if (date === undefined) {
        throw new MkepisodeError(
          `${identity.name} carries no YYYY-MM-DD in its name, so adoption has no date to preserve — rename the directory to the canonical <date>-episode-<n>-<slug> form first`,
        )
      }
      const manifestPath = path.join(identity.dir, "episode.yaml")
      // `wx` IS the atomicity primitive here: it fails when the manifest
      // appeared between the check and the write. The temp-file + rename dance
      // the creation path needs is actively wrong for adoption — rename(2)
      // REPLACES its destination, and an `rm` of a temp file we may not have
      // written deletes someone else's work under a comment claiming otherwise.
      await writeFile(
        manifestPath,
        buildManifestYaml({ ...vessel, slug: existing.slug ?? vessel.slug, date }),
        { encoding: "utf8", flag: "wx" },
      )
    } else {
      const refused = vessel.outOfSequence ? null : await outOfSequence(weave, chronicleRoot, vessel.number)
      if (refused) throw new MkepisodeError(refused)
      date = localDateStamp(now())
      identity = await weave.scaffoldEpisode(chronicleRoot, {
        number: vessel.number,
        slug: vessel.slug,
        series: vessel.series,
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
    }

    // The edge the answer calls for, before registration so the card is written once.
    const field = vessel.other && weave.CHAPTER_OR_EPISODE_RULE.find((rule) => rule.branch === vessel.openedAs.branch).lineage
    if (field) {
      await weave.appendLineageEdge({
        episodeYamlPath: path.join(identity.dir, "episode.yaml"),
        field,
        target: { episode: vessel.other.number, path: vessel.other.path },
        relation: vessel.openedAs.reason,
      })
    }

    const lines = [
      `${adopted ? "adopted" : "created"}: ${identity.dir}`,
      `  episode: ${identity.number ?? vessel.number}`,
      `  slug: ${identity.slug ?? vessel.slug}`,
      `  goal: ${vessel.goal}`,
      `  references: ${vessel.references.length}`,
      `  audience: ${vessel.audience}, read by ${readBy(vessel.audience, place)}`,
      ...(field ? [`  ${field}: ${vessel.other.name}`] : []),
    ]

    if (registration.enabled) {
      const outcome = await registerVesselNode(
        weave,
        registration.url,
        { ...vessel, number: identity.number ?? vessel.number },
        identity,
      )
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
      if (field) {
        const edge = await weave
          .projectLineageEdge(registration.url, {
            fromNodeId: `chronicle:${identity.name}`,
            toNodeId: `chronicle:${vessel.other.path}`,
            relationshipType: field,
            description: vessel.openedAs.reason,
          })
          .catch((error) => ({ state: "pending", error: describeError(error) }))
        if (edge.error) stderr.write(`mkepisode: lineage edge ${edge.state} — ${edge.error}\n`)
        lines.push(`  edge: ${edge.state} ${field}`)
      }
    }
    if (!adopted && !vessel.openedAs) {
      stderr.write(
        [
          ...(await chapterOrEpisode(weave, chronicleRoot, vessel, identity.name).catch(() => [])),
          `No branch was given for episode ${identity.number ?? vessel.number}. If one of these holds, relate them: inquiry-weave lineage --from ${identity.number ?? vessel.number} --to <episode> --kind continues-from|branch-of --relation <why>`,
          "",
        ].join("\n"),
      )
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
  AUDIENCE_READERS,
  buildManifestYaml,
  loadInquiryWeave,
  isMissingInquiryWeavePackage,
  localDateStamp,
  resolveRegistration,
  findSourceIssue,
  MW_RECEIPT_BASENAME,
  MkepisodeUsageError,
  MkepisodeError,
}
