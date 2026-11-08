"use strict"

/**
 * validate — hold a book to the vessel it claims to come from.
 *
 * Two questions, and both are structural rather than aesthetic:
 *
 *   1. **Has the ground moved?** Each stamped passage says which vessel unit it
 *      was derived from and what hash that unit carried at the time. Re-reading
 *      the vessel and comparing is how a book that still reads as current gets
 *      caught being stale — the honesty half of PARITY ALWAYS.
 *   2. **Can every path be walked?** A link with no passage behind it is a
 *      choice nobody can take; a passage nothing links to is a page nobody can
 *      reach. ep014 shipped with the first kind and it only surfaced when a
 *      reader opened a door.
 *
 * Exit 0 when clean, 1 on drift or a dangling link, 2 on usage. Unstamped
 * passages are reported, never failed: a hand-authored passage is allowed to
 * exist, it simply cannot be verified, and the count is the point.
 */

const { readFile } = require("node:fs/promises")

const { readVessel } = require("./vessel.js")
const { loadInquiryWeave } = require("./mkepisode.js")
const { UNSTAMPED, parseTwee, walkGraph, isSpecial, scanHarloweCollisions } = require("./twee.js")
const { resolveEpisodeDir } = require("./sketch.js")

const USAGE = `Usage: passages validate --episode <ref> --twee <file> [--chronicle-root <dir>]

Re-reads the vessel, compares every stamped hash against the vessel's own
current records, and walks every internal link.

Flags:
  -e, --episode <ref>       required; episode number, directory name, or path
  -t, --twee <file>         required; the .twee book to validate
      --chronicle-root <d>  explicit root (default: $MIADI_CHRONICLE_ROOT)
      --json                emit the report as JSON
  -h, --help

Exits 1 when a stamp has drifted from the vessel or a link points at no passage.
`

class ValidateUsageError extends Error {}

/** The hash the vessel records TODAY for each addressable source key. */
function currentHashes(vessel) {
  const map = new Map()
  for (const inquiry of vessel.inquiries) {
    map.set(`inquiry/weave.yaml#${inquiry.artefact}`, inquiry.recordedHash ?? UNSTAMPED)
  }
  for (const entry of vessel.media) {
    map.set(entry.manifestFile, entry.recordedHash ?? UNSTAMPED)
  }
  return map
}

function compareStamps(vessel, parsed) {
  const known = currentHashes(vessel)
  const matched = []
  const drifted = []
  const missingUnit = []
  const unstamped = []
  for (const passage of parsed.passages) {
    if (isSpecial(passage)) continue
    const stamp = passage.stamp
    if (!stamp) {
      unstamped.push({ passage: passage.name, reason: "no passages-sketch stamp" })
      continue
    }
    const claimed = stamp["source-tree-sha256"]
    const source = stamp.source
    if (claimed === undefined || claimed === UNSTAMPED) {
      unstamped.push({ passage: passage.name, source, reason: stamp.reason ?? "stamped unstamped" })
      continue
    }
    if (!known.has(source)) {
      missingUnit.push({ passage: passage.name, source, claimed })
      continue
    }
    const actual = known.get(source)
    if (actual === claimed) matched.push({ passage: passage.name, source, hash: claimed })
    else drifted.push({ passage: passage.name, source, claimed, actual })
  }
  return { matched, drifted, missingUnit, unstamped }
}

function describeError(error) {
  return error instanceof Error ? error.message : String(error)
}

function parseArgs(argv) {
  const parsed = {}
  const valueOf = (index, flag) => {
    const value = argv[index + 1]
    if (value === undefined) throw new ValidateUsageError(`flag ${flag} requires a value`)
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
      case "-t":
      case "--twee":
        parsed.twee = valueOf(index, token)
        index += 1
        break
      case "--chronicle-root":
        parsed.chronicleRoot = valueOf(index, token)
        index += 1
        break
      case "--json":
        parsed.json = true
        break
      default:
        throw new ValidateUsageError(`unknown argument '${token}'`)
    }
  }
  return parsed
}

async function runValidate(argv, options = {}) {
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
    if (parsed.episode === undefined) throw new ValidateUsageError("-e/--episode is required")
    if (parsed.twee === undefined) throw new ValidateUsageError("-t/--twee is required")

    const { dir } = await resolveEpisodeDir(parsed.episode, parsed.chronicleRoot, env, load)
    const vessel = await readVessel(dir)
    const source = await readFile(parsed.twee, "utf8")
    const parsedTwee = parseTwee(source)
    const stamps = compareStamps(vessel, parsedTwee)
    const walk = walkGraph(parsedTwee)
    const collisions = scanHarloweCollisions(source)

    const failed = stamps.drifted.length > 0 || stamps.missingUnit.length > 0 || walk.dangling.length > 0

    if (parsed.json) {
      stdout.write(
        `${JSON.stringify(
          {
            episode: vessel.number,
            vessel: vessel.name,
            twee: parsed.twee,
            passages: walk.walkableCount,
            entry: walk.entry,
            stamps,
            walk,
            collisions,
            ok: !failed,
          },
          null,
          2,
        )}\n`,
      )
      return failed ? 1 : 0
    }

    const lines = [
      `episode ${vessel.number} — ${vessel.name}`,
      `book: ${parsed.twee}`,
      `passages: ${walk.walkableCount} walkable, entry '${walk.entry ?? "none"}', ${walk.reachedCount} reachable`,
      "",
      "provenance",
      `  matched:      ${stamps.matched.length}`,
      `  DRIFTED:      ${stamps.drifted.length}`,
      `  source gone:  ${stamps.missingUnit.length}`,
      `  unstamped:    ${stamps.unstamped.length}`,
    ]
    for (const entry of stamps.drifted) {
      lines.push(
        `  ! ${entry.passage}: ${entry.source}`,
        `      stamped ${entry.claimed}`,
        `      vessel  ${entry.actual}`,
      )
    }
    for (const entry of stamps.missingUnit) {
      lines.push(`  ! ${entry.passage}: source '${entry.source}' no longer exists in the vessel`)
    }
    lines.push(
      "",
      "the walk",
      `  dangling links: ${walk.dangling.length}`,
      `  unreachable:    ${walk.unreachable.length}`,
    )
    for (const entry of walk.dangling) lines.push(`  ! ${entry.from} -> ${entry.target} (no such passage)`)
    for (const name of walk.unreachable) lines.push(`  · ${name} is reachable from nothing`)
    lines.push("", `harlowe markup candidates: ${collisions.length} (intentional macros and styling are listed too)`)
    for (const collision of collisions) lines.push(`  · ${collision.kind}: ${collision.token}`)
    lines.push("", failed ? "RESULT: drift or a broken path — this book does not match its vessel" : "RESULT: clean")
    stdout.write(`${lines.join("\n")}\n`)
    return failed ? 1 : 0
  } catch (error) {
    if (error instanceof ValidateUsageError) {
      stderr.write(`validate: ${error.message}\n${USAGE}`)
      return 2
    }
    stderr.write(`validate: ${describeError(error)}\n`)
    return 1
  }
}

module.exports = {
  runValidate,
  compareStamps,
  currentHashes,
  parseArgs,
  USAGE,
  ValidateUsageError,
}
