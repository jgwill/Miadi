/**
 * inquiry-weave CLI — pure runCli(argv, options), side-effect-free on import.
 *
 * Exit codes: 0 ok, 1 operational error, 2 usage/resolution error.
 */

import { readFile, writeFile } from "node:fs/promises"
import { isAbsolute, join, resolve } from "node:path"
import { hasMwUrlEnv, resolveEnv, type WeaveEnv, type WeaveEnvOptions } from "./env.js"
import {
  ArtefactResolutionError,
  buildArtefactName,
  ensureEpisodePrefix,
  resolveArtefact,
  scaffoldVessel,
  type ArtefactIdentity,
} from "./artefact.js"
import {
  AmbiguousEpisodeError,
  anchorScaffoldIssue,
  EpisodeResolutionError,
  parseEpisodeName,
  resolveEpisode,
  scaffoldEpisode,
  type EpisodeIdentity,
} from "./episode.js"
import { createIssue, IssueCreationError } from "./issue.js"
import { issueBodyFromArtefact } from "./issue-content.js"
import { buildChronicleCatalog } from "./catalog.js"
import { osc8, readWebBases, resolveCapabilityRefForTerminal, resolveFeatureRefForTerminal, resolveForTerminal, resolveFoundationRefForTerminal, resolvePersonRefForTerminal, resolveTmuxRefForTerminal, resolveWheelRefForTerminal } from "./chronicle-terminal.js"
import { isCapabilityUri } from "./capability-dsl.js"
import { isFeatureUri } from "./feature-dsl.js"
import { isTmuxUri } from "./tmux-dsl.js"
import { isPersonUri } from "./person-dsl.js"
import { isFoundationUri } from "./foundation-dsl.js"
import { isWheelRefUri } from "./chronicle-dsl.js"
import { buildStoryLibraryCatalog, resolveStoriesRoot } from "./story-library.js"
import {
  FIRST_UNIVERSE,
  indexStoriesByEpisode,
  type ChronicleManifest,
  type CompatibilityDiagnostic,
  type StoryLibraryManifest,
} from "@miadi/episodic-memory-schema"
import { relate, type RelateResult } from "./relate.js"
import {
  appendLineageEdge,
  lineageFieldOf,
  LineageError,
  type AppendLineageEdgeResult,
  type LineageField,
} from "./lineage.js"
import { projectLineageEdge, type LineageEdgeOutcome } from "./lineage-edge.js"
import {
  episodeNodeId,
  registerEpisodeNode,
  type EpisodeNodeOutcome,
} from "./episode-node.js"
import { installSkill, skillMarkdown, SkillInstallError } from "./skill.js"
import { syncArtefact, type SyncResult } from "./sync.js"
import { artefactStatus, episodeStatus } from "./status.js"
import { commentOnArtefactIssue, openArtefactIssue, viewArtefactIssue } from "./artefact-issue.js"
import { registerArtefact, registerEpisode, type RegisterResult } from "./register.js"
import { readArtefactWeave, readEpisodeWeave, WeaveError } from "./weave.js"
import { openInquiry, type OpenedIssue, type OpenInquiryResult } from "./open.js"
import { EpisodeServiceError, resolveDoorContext } from "./mint.js"
import { episodeAudience, type VisitorFiles } from "./audience.js"
import { resumeSavedResearch } from "./research.js"
import { UniverseError, hostUniverses, isMiadiChronicle, refuseWithoutMemory, resolveUniverse } from "./universe.js"
import { landOwed, landWritten, type LandPathsResult } from "./git-landing.js"
import { listUncommitted, type UncommittedFile } from "./uncommitted.js"

export interface CliStreams {
  stdout: { write(chunk: string): unknown }
  stderr: { write(chunk: string): unknown }
}

export interface RunCliOptions extends Partial<CliStreams> {
  env?: NodeJS.ProcessEnv
  now?: () => Date
}

class UsageError extends Error {}

const USAGE = `Usage: inquiry-weave <command> [flags]

Commands:
  weave    --artefact <name|path> (--episode <ref> | --new-episode <slug> [--title <t>])
           Weaves an artefact into an episode: records the weave on both sides
           and copies the artefact into the episode's inquiry/ folder.
           (promote is its older name.)
  relate   --artefact <name|path> --episode <num|name|path> [--issue owner/repo#N]
           Records the weave on both sides without copying (weave's first half).
  inquire  (--episode <ref> | --new-episode <slug>)
           (--artefact <name|path> | --slug <new-artefact-slug>)
           [--title <t>] [--body <text> | --body-file <path>]
           [--repo owner/repo] [--no-issue]
           Creates the GitHub issue with gh and immediately weaves it. Use
           --artefact . from an existing inquiry folder; --slug creates a new
           empty artefact vessel under the inquiry root.
  issue    [create] [--artefact <name|path>] [--title <t>] [--body <text> | --body-file <path>]
           [--repo owner/repo] [--issue owner/repo#N] [--force] [--dry-run]
           Creates the GitHub issue the artefact's inquiry is followed in and
           records it in the artefact's .weave.yaml. The artefact defaults to the
           current folder, and no episode is needed. An artefact whose .weave.yaml
           already names its issue is left as it is. --issue records an issue
           that already exists. An artefact whose .hch/issue_<N>.env (issue_add)
           names an issue is refused unless --issue or --force is given.
           [--label <a,b>] labels the created issue (the repository must have them).
  open     [--artefact <name|path>] [--episode <ref> | --new-episode <title> [--goal <text>]]
           [--title <t>] [--label <a,b>]
           [--actions-file <path> --actions-label <a,b> [--actions-title <t>] [--actions-relation <text>]]
           [--no-land] [--dry-run]
           Opens an artefact folder (default: the current folder) as an inquiry
           followed in two issues: the inquiry issue, whose body is the folder's
           documents (label: inquiry), and the actions issue, read from
           --actions-file (a first line '# <title>' is its title), labelled by its
           type. Records both in .weave.yaml (issue, related_issues), weaves the
           folder into the episode through the episode door (relate, sync,
           register, land), and commits and pushes the folder in the shelf's own
           repository. Without --episode the episode is the one the folder is
           already woven into, else the number its ep<N>- prefix carries.
           Re-running reuses the issues already recorded.
  issue view [--artefact <name|path>] [--json]
           The artefact's recorded issue: title, state, body, comments, and the
           episodes the artefact is woven into.
  issue comment (--body <text> | --body-file <path>) [--artefact <name|path>] [--dry-run]
           Adds a comment to the artefact's recorded issue.
  research resume --artefact <folder> [--title <t>] [--dry-run] [--json]
           Finishes a saved research report's delivery from its folder: the report
           is checked against its recorded sha256, its issue is recorded, found on
           GitHub or opened once, and the folder is committed and pushed. gh uses
           MIADI_INQUIRY_GITHUB_TOKEN when it is set.
  sync     (--artefact <ref> [--episode <ref>] | --episode <ref> [--all])
  status   (--episode <ref> | --artefact <ref>) [--json]
  register (--episode <ref> | --artefact <ref>) [--dry-run]
  lineage  --from <ref> --to <ref> --relation <text>
           [--kind continues-from|branch-of|relates-to] [--reverse [--reverse-relation <text>]]
           [--no-wheel]   author the manifest only; by default the relation is
                          ALSO projected onto the medicine wheel as an edge —
                          including when episode.yaml already carried it, which
                          is the case that most needs the wheel checked
  audience --episode <ref[,ref...]> [--set community|public --because <why>]
           [--confirm <code>] [--no-land] [--dry-run] [--json]
           Who can read each episode: community (people signed in to Miadi) or
           public (everyone), and how many files a visitor sees. --set changes
           it, commits and pushes. Opening one to the public first shows the
           files a visitor would see and writes nothing; repeat the command with
           the code it gives.
  resolve  <miadi-chronicle:...|miadi-ceremony:<id>|miadi-circle:<id>|miadi-foundation:<slug>|miadi-capability:<owner>/<repo>/<kind>/<name>|miadi-tmux:<account>@<host>:<session>|miadi-person:<node id>>
           [--base local|internal|public] [--local]
           [--verify] [--web-url <url>] [--raw] [--json]
           one reference -> every door it opens: the room on each front that
           answers (local / tailnet / public) and the bytes on this host.
           --base local|internal|public leads with one; --local leads with the
           file. A preference reorders the doors, it never removes one.
           --verify asks the wheel whether the episode is really on it: the
           wheel and forgewright page doors are client-routed and answer 200
           for any name, so only GET /api/nodes/<id> can be believed.
  land-files --door <who wrote them> --subject <text> [--by <name>] [--body <text>] [--json] -- <file>...
           Commits exactly these files of the chronicle and pushes them, after
           what earlier landings owe. A raw recording is never committed. What
           cannot be landed now is kept as owed, the next landing by any door
           takes it, and the exit code is 1. With no file: tries what is owed.
  uncommitted [--json]
           What the chronicle checkout holds that is not committed, since when,
           and the door or session that wrote it. Commits nothing.
  catalog  [--chronicle-root <dir>] [--universe <name>] [--series <id>] [--json]
  universes [--json]
           The universes of this host, the one this folder and session are in, and
           what the host's list names that cannot be read. Writes nothing.
  stories  [--stories-root <dir>] [--json]
  skill    show | install [--global] [--force] [--claude-symlink]
  terminal moved: the Terminator plugin and the desktop handler that make a
           miadi-chronicle: reference clickable are the miadi-terminal apt
           package (jgwill/miadi-orchestration-kit). Prints how to install it.

Global flags:
  --inquiry-root <dir>    (default: $MIADI_INQUIRY_ROOT, $INQUIRY_ROOT)
  --universe <name|id>    the universe to work in. Default: $MIADI_UNIVERSE, then the
                          folder one is in, then the only universe of this host. With
                          several and none named, nothing is written.
  --series <id>           a series of that universe. Default: the folder one is in, then
                          the only one it has
  --chronicle-root <dir>  the folder of the episodes itself (default: the series' folder,
                          which for the Miadi Chronicle is $MIADI_CHRONICLE_ROOT)
  --stories-root <dir>    (default: $MIADI_STORIES_ROOT, then the Twine shelf)
  --repo <owner/repo>     (default: $MIADI_INQUIRY_REPO)
  --mw-url <url>          (default: $MIADI_CHRONICLE_MW_URL, then the legacy
                          $MW_API_URL_OVERRIDE / $MW_API_URL)
  --web-url <url>         (default: $MIADI_WEB_URL) last rung of resolve
  --dry-run --json --help

The package relates and syncs; it never generates inquiry content, and it never
authors a story — catalog and stories read the two shelves, nothing more.
`

const VALUE_FLAGS = new Set([
  "artefact",
  "episode",
  "issue",
  "slug",
  "title",
  "body",
  "body-file",
  "repo",
  "new-episode",
  "inquiry-root",
  "chronicle-root",
  "stories-root",
  "series",
  "universe",
  "mw-url",
  "from",
  "to",
  "relation",
  "kind",
  "reverse-relation",
  "web-url",
  "base",
  "bin-path",
  "default-base",
  "label",
  "goal",
  "actions-file",
  "actions-title",
  "actions-label",
  "actions-relation",
  "set",
  "because",
  "confirm",
  "door",
  "by",
  "subject",
])
const BOOLEAN_FLAGS = new Set([
  "no-issue",
  "no-wheel",
  "all",
  "dry-run",
  "json",
  "help",
  "reverse",
  "global",
  "force",
  "claude-symlink",
  "raw",
  "local",
  "verify",
  "enable",
  "no-land",
])

interface ParsedArgs {
  command?: string
  flags: Map<string, string | boolean>
}

function parseArgs(argv: string[]): ParsedArgs {
  const flags = new Map<string, string | boolean>()
  let command: string | undefined
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index]
    if (token === "-h") {
      flags.set("help", true)
      continue
    }
    if (token.startsWith("--")) {
      const name = token.slice(2)
      if (BOOLEAN_FLAGS.has(name)) {
        flags.set(name, true)
        continue
      }
      if (VALUE_FLAGS.has(name)) {
        const value = argv[index + 1]
        if (value === undefined || value.startsWith("--")) {
          throw new UsageError(`flag --${name} requires a value`)
        }
        flags.set(name, value)
        index += 1
        continue
      }
      throw new UsageError(`unknown flag --${name}`)
    }
    if (command === undefined) {
      command = token
      continue
    }
    throw new UsageError(`unexpected argument '${token}'`)
  }
  return { command, flags }
}

function stringFlag(flags: ParsedArgs["flags"], name: string): string | undefined {
  const value = flags.get(name)
  return typeof value === "string" ? value : undefined
}

/** A comma-separated flag value as a list; absent or empty gives []. */
function listFlag(flags: ParsedArgs["flags"], name: string): string[] {
  return (stringFlag(flags, name) ?? "").split(",").map((item) => item.trim()).filter(Boolean)
}

function requireFlag(flags: ParsedArgs["flags"], name: string): string {
  const value = stringFlag(flags, name)
  if (value === undefined) throw new UsageError(`--${name} is required`)
  return value
}

interface CommandContext {
  env: WeaveEnv
  flags: ParsedArgs["flags"]
  processEnv: NodeJS.ProcessEnv
  now: () => Date
  json: boolean
  out: CliStreams["stdout"]
  /** What `land-files` was given after `--`. */
  operands?: string[]
}

function emit(context: CommandContext, payload: unknown, human: string[]): void {
  if (context.json) {
    context.out.write(`${JSON.stringify(payload, null, 2)}\n`)
  } else {
    context.out.write(`${human.join("\n")}\n`)
  }
}

const RELATE_PRESENT_VERB: Record<string, string> = {
  related: "relate",
  promoted: "promote",
  woven: "weave",
}

function relateLines(result: RelateResult, verb = "related"): string[] {
  const prefix = result.dryRun ? `would ${RELATE_PRESENT_VERB[verb] ?? verb}` : verb
  const lines = [
    `${prefix}: ${result.artefact}`,
    `  artefact: ${result.artefactDir}`,
    `  episode:  ${result.episodeDir}`,
    `  issue:    ${result.issue ?? "(none woven)"}${result.issueSource ? ` [${result.issueSource}]` : ""}`,
  ]
  if (result.backLinkAppended) lines.push("  back-link appended to artefact AGENTS.md")
  for (const diagnostic of result.diagnostics) lines.push(`  note: ${diagnostic}`)
  return lines
}

function syncLines(result: SyncResult): string[] {
  return [
    `${result.status}: ${result.artefact} -> ${result.copyDir}`,
    `  files: ${result.manifest.file_count}, bytes: ${result.manifest.bytes_total}, tree: ${result.manifest.tree_sha256.slice(0, 12)}…`,
  ]
}

async function doRelate(context: CommandContext, artefact: ArtefactIdentity, episode: EpisodeIdentity): Promise<RelateResult> {
  return relate({
    artefact,
    episode,
    issue: stringFlag(context.flags, "issue"),
    now: context.now,
    dryRun: context.flags.get("dry-run") === true,
  })
}

async function commandRelate(context: CommandContext): Promise<number> {
  const artefact = resolveArtefact(context.env.inquiryRoot, requireFlag(context.flags, "artefact"))
  const episode = await resolveEpisode(context.env.chronicleRoot, requireFlag(context.flags, "episode"))
  const result = await doRelate(context, artefact, episode)
  emit(context, result, relateLines(result))
  return 0
}

async function commandPromote(context: CommandContext): Promise<number> {
  const artefact = resolveArtefact(context.env.inquiryRoot, requireFlag(context.flags, "artefact"))
  const newSlug = stringFlag(context.flags, "new-episode")
  const episodeRef = stringFlag(context.flags, "episode")
  if ((newSlug === undefined) === (episodeRef === undefined)) {
    throw new UsageError("weave (promote) needs exactly one of --episode or --new-episode <slug>")
  }
  const dryRun = context.flags.get("dry-run") === true
  const episode = newSlug
    ? await scaffoldEpisode(context.env.chronicleRoot, {
        slug: newSlug,
        series: context.env.series,
        title: stringFlag(context.flags, "title"),
        dryRun,
      })
    : await resolveEpisode(context.env.chronicleRoot, episodeRef!)
  const related = await doRelate(context, artefact, episode)
  const synced = await syncArtefact(artefact.dir, episode.dir, {
    dryRun,
    // promote previews a relation doRelate has deliberately not persisted in dry-run.
    allowUnrelated: true,
    now: context.now,
  })
  emit(context, { related, synced }, [
    ...(newSlug ? [`${dryRun ? "would scaffold" : "scaffolded"} episode: ${episode.dir}`] : []),
    ...relateLines(related, "woven"),
    ...syncLines(synced),
  ])
  return 0
}

async function commandInquire(context: CommandContext): Promise<number> {
  const episodeRef = stringFlag(context.flags, "episode")
  const newEpisodeSlug = stringFlag(context.flags, "new-episode")
  if ((episodeRef === undefined) === (newEpisodeSlug === undefined)) {
    throw new UsageError("inquire needs exactly one of --episode <ref> or --new-episode <slug>")
  }
  const dryRun = context.flags.get("dry-run") === true
  const episode = newEpisodeSlug !== undefined
    ? await scaffoldEpisode(context.env.chronicleRoot, {
        slug: newEpisodeSlug,
        series: context.env.series,
        title: stringFlag(context.flags, "title"),
        dryRun,
      })
    : await resolveEpisode(context.env.chronicleRoot, episodeRef!)
  const artefactRef = stringFlag(context.flags, "artefact")
  const slug = stringFlag(context.flags, "slug")
  if ((artefactRef === undefined) === (slug === undefined)) {
    throw new UsageError("inquire needs exactly one of --artefact <name|path> or --slug <new-slug>")
  }
  if (slug !== undefined && episode.number === undefined) {
    throw new WeaveError(
      `episode '${episode.name}' has no parseable number — artefact naming needs ep<NNN>`,
    )
  }
  const createdVessel = slug !== undefined
  let artefact = createdVessel
    ? await scaffoldVessel(
        context.env.inquiryRoot,
        buildArtefactName({ episodeNumber: episode.number!, slug, date: context.now() }),
        { dryRun },
      )
    : resolveArtefact(
        context.env.inquiryRoot,
        artefactRef === "." ? process.cwd() : artefactRef!,
      )
  let renamedFrom: string | undefined
  if (!createdVessel) {
    if (episode.number === undefined) {
      throw new WeaveError(
        `episode '${episode.name}' has no parseable number — the artefact cannot receive its required ep<number>- prefix`,
      )
    }
    const prefixed = await ensureEpisodePrefix(artefact, episode.number, { dryRun })
    artefact = prefixed.artefact
    renamedFrom = prefixed.renamedFrom
  }

  const body = stringFlag(context.flags, "body")
  const bodyFile = stringFlag(context.flags, "body-file")
  if (body !== undefined && bodyFile !== undefined) {
    throw new UsageError("use only one of --body or --body-file")
  }

  let issue: string | undefined
  let issueUrl: string | undefined
  let issueSource: "created" | "artefact-weave" | undefined
  if (!dryRun && context.flags.get("no-issue") !== true) {
    const existing = await readArtefactWeave(artefact.dir)
    if (existing?.issue) {
      issue = existing.issue
      issueUrl = existing.issue_url
      issueSource = "artefact-weave"
    } else {
      const issueBody = bodyFile !== undefined
        ? await readFile(resolve(bodyFile), "utf8")
        : body ?? await issueBodyFromArtefact(artefact.dir, episode.name)
      const created = await createIssue({
        title: stringFlag(context.flags, "title") ?? artefact.dir,
        body: issueBody,
        repo: context.env.repo,
        cwd: artefact.dir,
        env: context.processEnv,
      })
      issue = created.issue
      issueUrl = created.issue_url
      issueSource = "created"
    }
  }
  const result = await relate({
    artefact,
    episode,
    issue,
    issueUrl,
    issueSource,
    now: context.now,
    dryRun,
  })
  const issueAnchored =
    newEpisodeSlug !== undefined && !dryRun && result.issue !== undefined
      ? await anchorScaffoldIssue(episode.dir, result.issue)
      : false
  const synced = newEpisodeSlug !== undefined
      ? await syncArtefact(artefact.dir, episode.dir, {
        dryRun,
        allowUnrelated: dryRun,
        now: context.now,
      })
    : undefined

  let episodeRegistration: EpisodeNodeOutcome | undefined
  const registerEpisode =
    newEpisodeSlug !== undefined &&
    !dryRun &&
    isMiadiChronicle(context.env) &&
    (context.flags.has("mw-url") || hasMwUrlEnv(context.processEnv))
  if (registerEpisode) {
    episodeRegistration = await registerEpisodeNode(context.env.mwUrl, {
      episodeName: episode.name,
      name: `Episode ${episode.number} — ${stringFlag(context.flags, "title") ?? episode.slug ?? newEpisodeSlug}`,
      description: `Inquiry ${artefact.name}`,
      sourceIssue: result.issue,
    })
    await writeFile(
      join(episode.dir, ".mw-registration.json"),
      `${JSON.stringify({
        ...episodeRegistration,
        timestamp: context.now().toISOString(),
        url: context.env.mwUrl,
      }, null, 2)}\n`,
      "utf8",
    )
  }

  emit(context, { vessel: artefact, related: result, issueAnchored, synced, episodeRegistration }, [
    ...(newEpisodeSlug !== undefined
      ? [`${dryRun ? "would scaffold" : "scaffolded"} episode: ${episode.dir}`]
      : []),
    ...(renamedFrom !== undefined
      ? [`${dryRun ? "would rename" : "renamed"} artefact: ${renamedFrom} -> ${artefact.dir}`]
      : []),
    createdVessel
      ? `${dryRun ? "would create vessel" : "vessel created"}: ${artefact.dir}`
      : `artefact: ${artefact.dir}`,
    ...(createdVessel ? ["  (empty by design — the inquiry's content is yours to write)"] : []),
    ...relateLines(result, "woven"),
    ...(issueAnchored ? [`episode issue anchor: ${result.issue}`] : []),
    ...(synced ? syncLines(synced) : []),
    ...(episodeRegistration
      ? [`episode registration: ${episodeRegistration.state} (${episodeRegistration.node_id})`]
      : []),
  ])
  return 0
}

async function syncOne(
  context: CommandContext,
  artefactDir: string,
  episodeDir: string,
): Promise<SyncResult> {
  return syncArtefact(artefactDir, episodeDir, {
    dryRun: context.flags.get("dry-run") === true,
    now: context.now,
  })
}

async function commandSync(context: CommandContext): Promise<number> {
  const artefactRef = stringFlag(context.flags, "artefact")
  const episodeRef = stringFlag(context.flags, "episode")
  const results: SyncResult[] = []

  if (artefactRef) {
    const artefact = resolveArtefact(context.env.inquiryRoot, artefactRef)
    if (episodeRef) {
      const episode = await resolveEpisode(context.env.chronicleRoot, episodeRef)
      results.push(await syncOne(context, artefact.dir, episode.dir))
    } else {
      const weave = await readArtefactWeave(artefact.dir)
      if (!weave || weave.episodes.length === 0) {
        throw new WeaveError(
          `artefact ${artefact.name} is woven into no episode — run 'weave' or 'relate' first`,
        )
      }
      for (const link of weave.episodes) {
        const episodeDir = isAbsolute(link.path)
          ? link.path
          : join(context.env.chronicleRoot, link.path)
        results.push(await syncOne(context, artefact.dir, episodeDir))
      }
    }
  } else if (episodeRef) {
    const episode = await resolveEpisode(context.env.chronicleRoot, episodeRef)
    const weave = await readEpisodeWeave(episode.dir)
    if (!weave || weave.inquiries.length === 0) {
      throw new WeaveError(`episode ${episode.name} has no woven inquiries yet`)
    }
    if (weave.inquiries.length > 1 && context.flags.get("all") !== true) {
      throw new UsageError(
        `episode ${episode.name} has ${weave.inquiries.length} inquiries — pass --all, or --artefact to pick one:\n` +
          weave.inquiries.map((entry) => `  ${entry.artefact}`).join("\n"),
      )
    }
    for (const entry of weave.inquiries) {
      results.push(await syncOne(context, join(context.env.inquiryRoot, entry.artefact), episode.dir))
    }
  } else {
    throw new UsageError("sync needs --artefact and/or --episode")
  }

  emit(
    context,
    results,
    results.flatMap((result) => syncLines(result)),
  )
  return 0
}

async function commandStatus(context: CommandContext): Promise<number> {
  const artefactRef = stringFlag(context.flags, "artefact")
  const episodeRef = stringFlag(context.flags, "episode")
  if ((artefactRef === undefined) === (episodeRef === undefined)) {
    throw new UsageError("status needs exactly one of --episode or --artefact")
  }
  if (episodeRef) {
    const episode = await resolveEpisode(context.env.chronicleRoot, episodeRef)
    const report = await episodeStatus(context.env, episode)
    const lines = [
      `episode: ${report.episode.path}${report.episode.number !== undefined ? ` (#${report.episode.number})` : ""}`,
    ]
    for (const inquiry of report.inquiries) {
      lines.push(`  inquiry: ${inquiry.artefact}`)
      lines.push(`    issue:     ${inquiry.issue ?? "(none woven)"}`)
      for (const related of inquiry.related_issues ?? []) {
        lines.push(`    related:   ${related.issue}${related.kind ? ` (${related.kind})` : ""}`)
      }
      lines.push(`    freshness: ${inquiry.freshness}`)
      if (!inquiry.artefactExists) lines.push("    note: source artefact missing under inquiry root")
      for (const diagnostic of inquiry.diagnostics) lines.push(`    note: ${diagnostic}`)
    }
    for (const warning of report.warnings) lines.push(`  warning: ${warning}`)
    emit(context, report, lines)
    return 0
  }
  const artefact = resolveArtefact(context.env.inquiryRoot, artefactRef!)
  const report = await artefactStatus(context.env, artefact)
  const lines = [
    `artefact: ${report.artefact}`,
    `  issue: ${report.issue ?? "(none woven)"}`,
    ...(report.related_issues ?? []).map(
      (related) => `  related: ${related.issue}${related.kind ? ` (${related.kind})` : ""}`,
    ),
  ]
  for (const episode of report.episodes) {
    lines.push(`  episode: ${episode.path}`)
    lines.push(`    freshness: ${episode.freshness}`)
    for (const diagnostic of episode.diagnostics) lines.push(`    note: ${diagnostic}`)
  }
  for (const warning of report.warnings) lines.push(`  warning: ${warning}`)
  emit(context, report, lines)
  return 0
}

function registerLines(result: RegisterResult): string[] {
  const verb = result.dryRun ? "would register" : "registered"
  const lines = [
    `${verb}: ${result.registered.length} weave(s) -> ${result.mwUrl}/api/inquiry-weaves`,
  ]
  for (const weave of result.registered) {
    lines.push(`  ${weave.id} [${weave.state}]`)
    for (const diagnostic of weave.diagnostics) lines.push(`    note: ${diagnostic}`)
  }
  return lines
}

async function commandRegister(context: CommandContext): Promise<number> {
  const artefactRef = stringFlag(context.flags, "artefact")
  const episodeRef = stringFlag(context.flags, "episode")
  if ((artefactRef === undefined) === (episodeRef === undefined)) {
    throw new UsageError("register needs exactly one of --episode or --artefact")
  }
  const options = {
    dryRun: context.flags.get("dry-run") === true,
    now: context.now,
  }
  const result = episodeRef
    ? await registerEpisode(
        context.env,
        await resolveEpisode(context.env.chronicleRoot, episodeRef),
        options,
      )
    : await registerArtefact(
        context.env,
        resolveArtefact(context.env.inquiryRoot, artefactRef!),
        options,
      )
  emit(context, result, registerLines(result))
  return 0
}

function lineageFieldFromKind(kind: string): LineageField {
  const field = lineageFieldOf(kind)
  if (!field) throw new UsageError(`--kind must be continues-from, branch-of or relates-to (got '${kind}')`)
  return field
}

/**
 * One authored relation, in both records it must live in: the manifest on disk
 * and the edge on the wheel. They are reported together because reporting only
 * the first is what let a chronicle look woven and stay isolated.
 */
interface LineagePair {
  manifest: AppendLineageEdgeResult
  wheel?: LineageEdgeOutcome
}

function lineageLines(pair: LineagePair): string[] {
  const result = pair.manifest
  const verb = result.alreadyPresent
    ? "already present"
    : result.dryRun
      ? "would author"
      : "authored"
  const target =
    result.entry.episode !== undefined ? `episode ${result.entry.episode}` : result.entry.path
  const lines = [
    `${verb}: lineage.${result.field} -> ${target}`,
    `  in: ${result.episodeYamlPath}`,
  ]
  if (result.alreadyPresent) {
    // Deliberately no longer says "left unchanged" full stop. The manifest was
    // left unchanged; the wheel is a separate record and its line follows.
    lines.push("  note: the manifest already carried this relation")
  } else if (result.dryRun) {
    lines.push("  note: dry-run — no file written")
  }
  const wheel = pair.wheel
  if (wheel) {
    const wheelVerb = {
      created: "edge created on the wheel",
      "already-present": "edge already on the wheel",
      skipped: "edge would be created on the wheel (dry-run)",
      pending: "EDGE NOT ON THE WHEEL — owed",
    }[wheel.state]
    lines.push(`  wheel: ${wheelVerb} — ${wheel.edge_id}`)
    if (wheel.error) lines.push(`    reason: ${wheel.error}`)
  }
  return lines
}

function visitorFilesText(files: VisitorFiles): string {
  const kinds = Object.entries(files.kinds).map(([kind, count]) => `${count} ${kind}`).join(", ")
  const unlisted = files.unlisted ? `, and ${files.unlisted} more by address` : ""
  return `${files.count} files${kinds ? ` (${kinds})` : ""}${unlisted}`
}

async function commandAudience(context: CommandContext): Promise<number> {
  const refs = listFlag(context.flags, "episode")
  if (refs.length === 0) throw new UsageError("--episode is required (several are separated by commas)")
  const set = stringFlag(context.flags, "set")
  if (set === undefined && (context.flags.has("because") || context.flags.has("confirm"))) {
    throw new UsageError("--because and --confirm go with --set")
  }
  const result = await episodeAudience(resolveDoorContext({ chronicleRoot: context.env.chronicleRoot }, context.processEnv), refs, {
    set,
    because: stringFlag(context.flags, "because"),
    confirm: stringFlag(context.flags, "confirm"),
    dryRun: context.flags.get("dry-run") === true,
    land: context.flags.get("no-land") !== true,
  })
  const lines = result.episodes.map((one) => {
    const state = "state" in one && one.state !== "confirm" ? `${one.state}: ` : ""
    const sees = one.audience === "public" ? "a visitor sees" : "open to the public, a visitor would see"
    return `${state}${one.episode}\n  ${one.audience}, read by ${one.readBy}; ${sees} ${visitorFilesText(one.visitorFiles)}`
  })
  if (result.opening) {
    lines.push(
      "nothing is written. A visitor would see:",
      ...result.opening.files.map((file) => `  ${file}`),
      ...(result.opening.unlisted.length ? ["and could open by address:", ...result.opening.unlisted.map((file) => `  ${file}`)] : []),
      `to open it, repeat the command with --confirm ${result.opening.confirm}`,
    )
  }
  if (result.landing) lines.push(`commit: ${result.landing.commit.state}`, `push: ${result.landing.push.state}`)
  emit(context, result, lines)
  return 0
}

async function commandLineage(context: CommandContext): Promise<number> {
  const relation = requireFlag(context.flags, "relation")
  const from = await resolveEpisode(context.env.chronicleRoot, requireFlag(context.flags, "from"))
  const to = await resolveEpisode(context.env.chronicleRoot, requireFlag(context.flags, "to"))
  const field = lineageFieldFromKind(stringFlag(context.flags, "kind") ?? "relates-to")
  const dryRun = context.flags.get("dry-run") === true

  // `--no-wheel` authors the manifest only. The default is to project, because
  // the manifest alone is what made ep300, ep314 and ep315 read as woven while
  // the wheel held no edge between them.
  const skipWheel = context.flags.get("no-wheel") === true

  const results: LineagePair[] = []

  const forward = await appendLineageEdge({
    episodeYamlPath: join(from.dir, "episode.yaml"),
    field,
    target: { episode: to.number, path: to.path },
    relation,
    dryRun,
  })
  results.push({
    manifest: forward,
    // Projected whether or not the manifest changed — `alreadyPresent` is the
    // case that most needs the wheel checked, not a reason to skip it.
    wheel: skipWheel
      ? undefined
      : await projectLineageEdge(
          context.env.mwUrl,
          {
            fromNodeId: episodeNodeId(from.path),
            toNodeId: episodeNodeId(to.path),
            relationshipType: field,
            description: relation,
          },
          { dryRun },
        ),
  })

  const reverseRelation = stringFlag(context.flags, "reverse-relation")
  const wantReverse = context.flags.get("reverse") === true || reverseRelation !== undefined
  if (wantReverse) {
    const back = await appendLineageEdge({
      episodeYamlPath: join(to.dir, "episode.yaml"),
      field: "relates_to",
      target: { episode: from.number, path: from.path },
      relation: reverseRelation ?? relation,
      dryRun,
    })
    results.push({
      manifest: back,
      wheel: skipWheel
        ? undefined
        : await projectLineageEdge(
            context.env.mwUrl,
            {
              fromNodeId: episodeNodeId(to.path),
              toNodeId: episodeNodeId(from.path),
              relationshipType: "relates_to",
              description: reverseRelation ?? relation,
            },
            { dryRun },
          ),
    })
  }

  // `--json` keeps the manifest result FLAT and gains a `wheel` sibling. Nesting
  // it under `manifest` would have been tidier and would have broken every
  // existing reader of `payload[0].field` — the projection is an addition to
  // this command's contract, not a reshaping of it.
  emit(
    context,
    results.map((pair) => ({ ...pair.manifest, wheel: pair.wheel })),
    results.flatMap(lineageLines),
  )
  return 0
}

/**
 * Diagnostics as `note:` lines, identical ones collapsed with a count.
 * A 153-episode chronicle repeats the same optional-field note dozens of times;
 * the human view says so once. `--json` still carries every occurrence.
 */
function diagnosticLines(diagnostics: readonly CompatibilityDiagnostic[]): string[] {
  const counts = new Map<string, number>()
  for (const d of diagnostics) {
    const line = `  note: [${d.level}] ${d.code}${d.path ? ` ${d.path}` : ""} — ${d.message}`
    counts.set(line, (counts.get(line) ?? 0) + 1)
  }
  return [...counts.entries()].map(([line, count]) => (count > 1 ? `${line} (×${count})` : line))
}

/**
 * Both enumerators read a directory that may not exist on this host. Report the
 * root by name instead of surfacing a raw ENOENT stack.
 */
async function readRoot<T>(
  label: string,
  root: string,
  flag: string,
  build: () => Promise<T>,
): Promise<T> {
  try {
    return await build()
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code
    throw new WeaveError(
      `${label} unreadable: ${root}${code ? ` (${code})` : ""} — pass ${flag} or set the environment`,
    )
  }
}

/** Right-aligned episode number, or `--` for an entry that declares none. */
function episodeColumn(number: number | undefined): string {
  return number === undefined ? "  --" : String(number).padStart(4)
}

function catalogLines(chronicleRoot: string, manifest: ChronicleManifest): string[] {
  const lines = [
    `chronicle: ${chronicleRoot}`,
    `  ${manifest.episodes.length} episode(s) · series ${manifest.series} · parent ${manifest.parentNodeId}`,
  ]
  for (const episode of manifest.episodes) {
    const shape = episode.structured ? "yaml" : "name"
    const title = episode.title ? ` — ${episode.title}` : ""
    lines.push(`${episodeColumn(episode.number)} ${shape.padEnd(9)} ${episode.name}${title}`)
  }
  return [...lines, ...diagnosticLines(manifest.diagnostics)]
}

/**
 * Enumerate the chronicle root — the same read-model `/chronicle` renders,
 * answerable from a terminal instead of only from TypeScript.
 */
async function commandCatalog(context: CommandContext): Promise<number> {
  const chronicleRoot = context.env.chronicleRoot
  const manifest = await readRoot("chronicle root", chronicleRoot, "--chronicle-root", () =>
    buildChronicleCatalog(chronicleRoot, {
      series: stringFlag(context.flags, "series") ?? context.env.series,
      ...(context.env.universe ? { universe: context.env.universe } : {}),
      now: context.now,
    }),
  )
  emit(context, { chronicleRoot, manifest }, catalogLines(chronicleRoot, manifest))
  return 0
}

function storyLines(storiesRoot: string, manifest: StoryLibraryManifest): string[] {
  const byEpisode = indexStoriesByEpisode(manifest)
  const unclaimed = manifest.stories.filter((story) => story.episodeNumber === undefined).length
  const lines = [
    `stories: ${storiesRoot}`,
    `  ${manifest.stories.length} on the shelf · ${byEpisode.size} episode(s) indexed · ${unclaimed} carrying no episode number`,
  ]
  for (const story of manifest.stories) {
    lines.push(`${episodeColumn(story.episodeNumber)} ${story.kind.padEnd(9)} ${story.name}`)
  }
  const indexed = [...byEpisode.entries()]
    .sort(([left], [right]) => left - right)
    .map(([number, stories]) => `${number}(${stories.length})`)
  if (indexed.length > 0) lines.push(`  episodes: ${indexed.join(" ")}`)
  return [...lines, ...diagnosticLines(manifest.diagnostics)]
}

/**
 * Enumerate the published-story shelf. `linkStoryForms` attaches only the
 * entries that declare an episode number, so the count of the ones that do not
 * is printed beside the shelf — a story reachable from no episode is a finding,
 * not a silence.
 */
async function commandStories(context: CommandContext): Promise<number> {
  const storiesRoot = resolveStoriesRoot(
    stringFlag(context.flags, "stories-root"),
    context.processEnv,
  )
  const manifest = await readRoot("stories root", storiesRoot, "--stories-root", () =>
    buildStoryLibraryCatalog(storiesRoot, { now: context.now }),
  )
  emit(context, { storiesRoot, manifest }, storyLines(storiesRoot, manifest))
  return 0
}

async function commandSkill(context: CommandContext): Promise<number> {
  const action = stringFlag(context.flags, "subcommand")
  if (action === "show" || action === undefined) {
    context.out.write(skillMarkdown())
    return 0
  }
  if (action !== "install") {
    throw new UsageError(`skill knows 'show' and 'install', not '${action}'`)
  }
  const result = installSkill({
    global: context.flags.get("global") === true,
    force: context.flags.get("force") === true,
    claudeSymlink: context.flags.get("claude-symlink") === true,
  })
  const lines = [
    `installed: ${result.targetDir}`,
    ...result.files.map((file) => `  ${file}`),
  ]
  if (result.claudeLink) {
    lines.push(`claude symlink [${result.claudeLinkState}]: ${result.claudeLink}`)
  } else {
    lines.push("note: pass --claude-symlink to also link .claude/skills/inquiry-weave")
  }
  emit(context, result, lines)
  return 0
}

/**
 * `inquiry-weave resolve <uri>` — one chronicle reference, answered.
 *
 * The terminal half of SPEC-TERMINAL.md, and the reason the parser moved into
 * this package: one resolver now serves the terminal, the HTTP route, and the
 * articles surface, instead of §7.1 existing on one of the three.
 *
 * It answers offline. The catalog is a readdir over the chronicle root and the
 * open ladder prefers the vessel on this disk, so a reference resolves with the
 * Next.js surface down — which is the state it was in the day this was written.
 */
async function commandResolve(context: CommandContext): Promise<number> {
  const uri = stringFlag(context.flags, "subcommand")
  if (uri === undefined) {
    throw new UsageError("resolve needs a URI: inquiry-weave resolve <miadi-chronicle:...>")
  }
  if (isWheelRefUri(uri)) return commandResolveWheelRef(context, uri)
  if (isFoundationUri(uri)) return commandResolveFoundationRef(context, uri)
  if (isCapabilityUri(uri)) return commandResolveCapabilityRef(context, uri)
  if (isFeatureUri(uri)) return commandResolveFeatureRef(context, uri)
  if (isTmuxUri(uri)) return commandResolveTmuxRef(context, uri)
  if (isPersonUri(uri)) return commandResolvePersonRef(context, uri)
  const chronicleRoot = context.env.chronicleRoot
  const manifest = await readRoot("chronicle root", chronicleRoot, "--chronicle-root", () =>
    buildChronicleCatalog(chronicleRoot, { now: context.now }),
  )
  const bases = readWebBases(context.processEnv)
  const override = stringFlag(context.flags, "web-url")
  if (override !== undefined) bases.local = override
  const prefer = context.flags.get("local") === true
    ? ("local-file" as const)
    : (stringFlag(context.flags, "base") as "local" | "internal" | "public" | undefined)
  const result = await resolveForTerminal(uri, manifest.episodes, chronicleRoot, {
    bases,
    prefer,
    wheelUrl: context.env.mwUrl,
    verify: context.flags.get("verify") === true,
  })

  // Unparseable is a usage error; parseable-but-unresolved is DATA, reported
  // at exit 0 — a broken reference is a finding, not a crash (SPEC §2).
  if (!result) {
    throw new UsageError(
      `not a chronicle reference: ${uri} — expected miadi-chronicle:<episode-path>`,
    )
  }
  emit(context, result, resolveLines(result, context.flags.get("raw") === true))
  return 0
}

/**
 * `inquiry-weave resolve miadi-ceremony:<id>` or `miadi-circle:<id>` (SPEC §9,
 * jgwill/Miadi#680): the page on each front and the wheel's record. The page
 * asks the reader to sign in or take their seat, so only URLs are printed.
 */
async function commandResolveWheelRef(context: CommandContext, uri: string): Promise<number> {
  const bases = readWebBases(context.processEnv)
  const override = stringFlag(context.flags, "web-url")
  if (override !== undefined) bases.local = override
  const result = await resolveWheelRefForTerminal(uri, {
    bases,
    prefer: stringFlag(context.flags, "base") as "local" | "internal" | "public" | undefined,
    wheelUrl: context.env.mwUrl,
    verify: context.flags.get("verify") === true,
  })
  if (!result) {
    throw new UsageError(`not a ceremony or circle reference: ${uri} — expected miadi-ceremony:<id> or miadi-circle:<id>`)
  }
  const raw = context.flags.get("raw") === true
  const doors = raw
    ? result.destinations.map((d) => `[${d.label}]`)
    : result.destinations.map((d) => osc8(d.url, `[${d.label}]`))
  const lines = [`${result.kind} ${doors.join(" ")} <${result.canonical}>`, `  ${result.kind} ${result.id}`]
  if (result.wheel) {
    lines.push(
      result.wheel.exists
        ? `  wheel: holds ${result.wheel.names ?? result.id}`
        : `  wheel: does NOT hold ${result.id} (${result.wheel.error ?? `HTTP ${result.wheel.status}`})`,
    )
  }
  for (const door of result.destinations) lines.push(`  ${door.label.padEnd(16)} ${door.url}`)
  if (result.uri !== result.canonical) lines.push(`  canonical: ${result.canonical}   ('//' accepted, normalized away)`)
  emit(context, result, lines)
  return 0
}

/**
 * `inquiry-weave resolve miadi-foundation:<slug>[/<file>]` (SPEC §10,
 * jgwill/Miadi#713): the packet's page on each front, and its file when
 * MIADI_FOUNDATIONS_ROOT holds it.
 */
async function commandResolveFoundationRef(context: CommandContext, uri: string): Promise<number> {
  const bases = readWebBases(context.processEnv)
  const override = stringFlag(context.flags, "web-url")
  if (override !== undefined) bases.local = override
  const result = await resolveFoundationRefForTerminal(uri, {
    bases,
    prefer: stringFlag(context.flags, "base") as "local" | "internal" | "public" | undefined,
    foundationsRoot: context.processEnv.MIADI_FOUNDATIONS_ROOT || undefined,
  })
  if (!result) throw new UsageError(`not a foundation reference: ${uri} — expected miadi-foundation:<slug>[/<file>]`)
  const raw = context.flags.get("raw") === true
  const doors = raw ? result.destinations.map((d) => `[${d.label}]`) : result.destinations.map((d) => osc8(d.url, `[${d.label}]`))
  const lines = [`foundation ${doors.join(" ")} <${result.canonical}>`, `  foundation ${result.slug}${result.file ? ` · ${result.file}` : ""}`]
  for (const door of result.destinations) lines.push(`  ${door.label.padEnd(18)} ${door.url}`)
  if (result.uri !== result.canonical) lines.push(`  canonical: ${result.canonical}   ('//' accepted, normalized away)`)
  emit(context, result, lines)
  return 0
}

/** `inquiry-weave resolve miadi-tmux:<account>@<host>:<session>`: the open door on each front (jgwill/Miadi#968). */
/** `inquiry-weave resolve miadi-person:<node id>`: the identity record of one person on each front (jgwill/Miadi#1058). */
async function commandResolvePersonRef(context: CommandContext, uri: string): Promise<number> {
  const bases = readWebBases(context.processEnv)
  const override = stringFlag(context.flags, "web-url")
  if (override !== undefined) bases.local = override
  const result = resolvePersonRefForTerminal(uri, {
    bases,
    prefer: stringFlag(context.flags, "base") as "local" | "internal" | "public" | undefined,
  })
  if (!result) throw new UsageError(`not a person reference: ${uri} — expected miadi-person:<node id> (node:<being>:<digits>:<suffix>)`)
  const raw = context.flags.get("raw") === true
  const doors = raw ? result.destinations.map((d) => `[${d.label}]`) : result.destinations.map((d) => osc8(d.url, `[${d.label}]`))
  const lines = [`person ${doors.join(" ")} <${result.canonical}>`, `  ${result.id} · ${result.being}`]
  for (const door of result.destinations) lines.push(`  ${door.label.padEnd(18)} ${door.url}`)
  lines.push("  The record is an admin's; a signed-in reader gets the name and being from /api/chronicle/resolve.")
  emit(context, result, lines)
  return 0
}

async function commandResolveTmuxRef(context: CommandContext, uri: string): Promise<number> {
  const bases = readWebBases(context.processEnv)
  const override = stringFlag(context.flags, "web-url")
  if (override !== undefined) bases.local = override
  const result = resolveTmuxRefForTerminal(uri, {
    bases,
    prefer: stringFlag(context.flags, "base") as "local" | "internal" | "public" | undefined,
  })
  if (!result) throw new UsageError(`not a tmux reference: ${uri} — expected miadi-tmux:<account>@<host>:<session>`)
  const raw = context.flags.get("raw") === true
  const doors = raw ? result.destinations.map((d) => `[${d.label}]`) : result.destinations.map((d) => osc8(d.url, `[${d.label}]`))
  const lines = [`tmux session ${doors.join(" ")} <${result.canonical}>`, `  ${result.session} · ${result.account} on ${result.host}`]
  for (const door of result.destinations) lines.push(`  ${door.label.padEnd(18)} ${door.url}`)
  lines.push(`  cite as: ${result.citation}`)
  emit(context, result, lines)
  return 0
}

/**
 * `inquiry-weave resolve miadi-capability:<owner>/<repo>/<kind>/<name>`: the
 * capability's page on each front (Episode 568's Capability Registry).
 */
async function commandResolveCapabilityRef(context: CommandContext, uri: string): Promise<number> {
  const bases = readWebBases(context.processEnv)
  const override = stringFlag(context.flags, "web-url")
  if (override !== undefined) bases.local = override
  const result = resolveCapabilityRefForTerminal(uri, {
    bases,
    prefer: stringFlag(context.flags, "base") as "local" | "internal" | "public" | undefined,
  })
  if (!result) throw new UsageError(`not a capability reference: ${uri} — expected miadi-capability:<owner>/<repo>/<kind>/<name>`)
  const raw = context.flags.get("raw") === true
  const doors = raw ? result.destinations.map((d) => `[${d.label}]`) : result.destinations.map((d) => osc8(d.url, `[${d.label}]`))
  const lines = [`capability ${doors.join(" ")} <${result.canonical}>`, `  ${result.kind} ${result.name} · ${result.owner}/${result.repo}`]
  for (const door of result.destinations) lines.push(`  ${door.label.padEnd(18)} ${door.url}`)
  lines.push(`  cite as: ${result.citation}`)
  emit(context, result, lines)
  return 0
}

/**
 * `inquiry-weave resolve miadi-feature:<owner>/<repo>/<slug>`: the feature's
 * page on each front (jgwill/medicine-wheel#195).
 */
async function commandResolveFeatureRef(context: CommandContext, uri: string): Promise<number> {
  const bases = readWebBases(context.processEnv)
  const override = stringFlag(context.flags, "web-url")
  if (override !== undefined) bases.local = override
  const result = resolveFeatureRefForTerminal(uri, {
    bases,
    prefer: stringFlag(context.flags, "base") as "local" | "internal" | "public" | undefined,
  })
  if (!result) throw new UsageError(`not a feature reference: ${uri} — expected miadi-feature:<owner>/<repo>/<kebab-slug>`)
  const raw = context.flags.get("raw") === true
  const doors = raw ? result.destinations.map((d) => `[${d.label}]`) : result.destinations.map((d) => osc8(d.url, `[${d.label}]`))
  const lines = [`feature ${doors.join(" ")} <${result.canonical}>`, `  ${result.slug} · ${result.owner}/${result.repo} · ${result.nodeId}`]
  for (const door of result.destinations) lines.push(`  ${door.label.padEnd(18)} ${door.url}`)
  lines.push(`  cite as: ${result.citation}`)
  emit(context, result, lines)
  return 0
}

/**
 * Human-readable resolution.
 *
 * The label line is the marked anchor: `terminalRef` emits an OSC 8 hyperlink
 * AND the canonical URI in angle brackets on the same line. Both, always —
 * OSC 8 support cannot be detected, and its own spec says a hyperlink "should
 * not be the only means of figuring out the target." `--raw` drops the escape
 * for anything that must capture clean bytes.
 *
 * `modality` is printed here on every run. That is deliberate and it is this
 * field's whole warrant: HTTP's equivalent (RFC 7234's `Warning`) was obsoleted
 * for never being surfaced to users.
 */
function resolveLines(
  result: NonNullable<Awaited<ReturnType<typeof resolveForTerminal>>>,
  raw: boolean,
): string[] {
  const target = result.resolution.target
  const label = result.parsed.options.label ?? target.title ?? result.canonical
  const lines: string[] = []

  if (!target.resolved) {
    lines.push(`unresolved: ${result.canonical}`)
    lines.push(`  no episode matched '${target.segment}' under the chronicle root`)
    lines.push(`  modality: ${result.modality}`)
    return lines
  }

  // One OSC 8 anchor per door. Because label and target are independent under
  // a marked anchor, a single line can offer every way in — the room on each
  // front it answers on, and the bytes on this disk — while the canonical name
  // stays visible and host-free beside them.
  const doors = raw
    ? result.destinations.map((d) => `[${d.label}]`)
    : result.destinations.map((d) => osc8(d.url, `[${d.label}]`))
  lines.push(
    doors.length > 0
      ? `${label} ${doors.join(" ")} <${result.canonical}>`
      : `${label} <${result.canonical}>`,
  )
  lines.push(
    `  episode ${target.number ?? "--"} · ${target.name} · matched by ${target.matchedBy}`,
  )
  if (result.parsed.artifact) {
    // A wheel-backed kind has no file in the vessel BY DESIGN — saying "not
    // present" would report the architecture as an absence.
    const onWheel = result.destinations.some((d) => d.kind === "wheel-api")
    lines.push(
      result.artifact
        ? `  artifact ${result.parsed.artifact}: ${result.artifact.path}`
        : onWheel
          ? `  artifact ${result.parsed.artifact}: served by the wheel, not the vessel`
          : `  artifact ${result.parsed.artifact}: not present in this vessel`,
    )
    for (const alternate of result.artifact?.alternates ?? []) {
      lines.push(`    also matched: ${alternate}`)
    }
  }
  for (const waypoint of result.resolution.waypoints) {
    lines.push(
      waypoint.resolved
        ? `  via ${waypoint.name}`
        : `  via ${waypoint.segment} (unresolved — waypoints never fail the target)`,
    )
  }
  // Ambiguity is data, never hidden and never an error (SPEC §1).
  for (const alternate of target.alternates ?? []) {
    lines.push(`  ambiguous with: ${alternate}`)
  }
  if (result.wheel) {
    lines.push(
      result.wheel.exists
        ? `  wheel: on the wheel as ${result.wheel.nodeId}`
        : `  wheel: NOT on the wheel (${result.wheel.error ?? `HTTP ${result.wheel.status}`}) — ${result.wheel.nodeId}`,
    )
    if (!result.wheel.exists && !result.wheel.error) {
      // Unreachable is not absent; a 404 is. Only the second is a finding
      // about the episode rather than about the network.
      lines.push(`    the wheel page doors above will render empty for this one`)
    }
  }
  if (result.fragmentWarning) {
    lines.push(`  fragment refused: #${result.fragmentWarning.key}=${result.fragmentWarning.value}`)
    lines.push(`    ${result.fragmentWarning.reason}`)
  }
  for (const door of result.destinations) {
    lines.push(`  ${door.label.padEnd(14)} ${door.url}`)
  }
  // Two answers, deliberately not one: the room is where a human reads this,
  // the path is where the bytes are. A click that lands on raw JSON in a text
  // editor is not "arriving at episode 311".
  if (result.path) lines.push(`  path: ${result.path}`)
  lines.push(`  modality: ${result.modality}`)
  if (result.uri !== result.canonical) {
    lines.push(`  canonical: ${result.canonical}   (\'//\' accepted, normalized away)`)
  }
  return lines
}

/**
 * `inquiry-weave terminal` — moved to the miadi-terminal apt package.
 *
 * The click needs a plugin in the terminal emulator and a scheme handler on
 * the desktop, and neither needs node or a chronicle catalog: the client
 * builds `<MIADI_URL_BASE>/api/chronicle/open?uri=…` and the server resolves.
 * So it is installed like any other desktop integration, by the system's
 * package manager, not written into a home directory by this CLI. Contract:
 * rispecs/miadi-chronicle-dsl/SPEC-TERMINAL.md §3.
 */
const TERMINAL_MOVED = {
  moved: true,
  package: "miadi-terminal",
  source: "jgwill/miadi-orchestration-kit packages/miadi/deb/miadi-terminal",
  install: "sudo apt install miadi-terminal && miadi-terminal enable",
}

/** `terminal install|uninstall` asked for what this package no longer does. */
class TerminalMovedError extends Error {}

async function commandTerminal(context: CommandContext): Promise<number> {
  const action = stringFlag(context.flags, "subcommand") ?? "show"
  if (action === "show") {
    emit(context, TERMINAL_MOVED, [
      `the terminal handler is the ${TERMINAL_MOVED.package} apt package now`,
      `  source:  ${TERMINAL_MOVED.source}`,
      `  install: ${TERMINAL_MOVED.install}`,
      `  miadi-terminal enable moves aside the plugin and wrapper an earlier inquiry-weave wrote into your home`,
      `  and leaves its ~/.config/environment.d/50-miadi-chronicle.conf, which miadi-terminal status names`,
    ])
    return 0
  }
  if (action === "install" || action === "uninstall") {
    // On stderr with exit 1, so a script that silences stdout still fails loudly.
    throw new TerminalMovedError(
      `terminal ${action} moved to the ${TERMINAL_MOVED.package} apt package: ${TERMINAL_MOVED.install}`,
    )
  }
  throw new UsageError(`unknown terminal action '${action}' — only 'terminal show' remains`)
}

async function commandIssue(context: CommandContext): Promise<number> {
  const action = stringFlag(context.flags, "subcommand") ?? "create"
  const ref = stringFlag(context.flags, "artefact") ?? "."
  const artefact = resolveArtefact(context.env.inquiryRoot, ref === "." ? process.cwd() : ref)
  const body = stringFlag(context.flags, "body")
  const bodyFile = stringFlag(context.flags, "body-file")
  if (body !== undefined && bodyFile !== undefined) {
    throw new UsageError("use only one of --body or --body-file")
  }
  if (action === "view") {
    const view = await viewArtefactIssue(artefact, context.processEnv)
    const t = view.view
    const lines = [
      `# ${t.title} (${t.state})`,
      `  issue:    ${view.issue}  ${t.url}`,
      `  artefact: ${view.artefactDir}`,
      `  author:   ${t.author?.login ?? "?"} · created ${t.createdAt ?? "?"} · updated ${t.updatedAt ?? "?"}`,
      ...(t.labels?.length ? [`  labels:   ${t.labels.map((l) => l.name).join(", ")}`] : []),
      ...view.episodes.map((e) => `  woven into ${e.number !== undefined ? `episode ${e.number}` : e.path}`),
      "",
      t.body?.trim() || "(no body)",
      ...(t.comments ?? []).flatMap((c) => ["", `## ${c.author?.login ?? "?"} @ ${c.createdAt ?? "?"}`, "", c.body?.trim() ?? ""]),
    ]
    emit(context, view, lines)
    return 0
  }
  if (action === "comment") {
    const text = bodyFile !== undefined ? await readFile(resolve(bodyFile), "utf8") : body
    if (text === undefined) throw new UsageError("issue comment needs --body <text> or --body-file <path>")
    const posted = await commentOnArtefactIssue(artefact, text, {
      dryRun: context.flags.get("dry-run") === true,
      env: context.processEnv,
    })
    emit(context, posted, [
      posted.dryRun ? `would comment on ${posted.issue} (${posted.bodyBytes} bytes)` : `commented on ${posted.issue}`,
      ...(posted.url ? [`  url:      ${posted.url}`] : []),
    ])
    return 0
  }
  if (action !== "create") {
    throw new UsageError(`issue knows 'create' (the default), 'view' and 'comment', not '${action}'`)
  }
  const result = await openArtefactIssue({
    artefact,
    repo: context.env.repo,
    title: stringFlag(context.flags, "title"),
    body: bodyFile !== undefined ? await readFile(resolve(bodyFile), "utf8") : body,
    issue: stringFlag(context.flags, "issue"),
    labels: listFlag(context.flags, "label"),
    force: context.flags.get("force") === true,
    dryRun: context.flags.get("dry-run") === true,
    env: context.processEnv,
  })
  const lines =
    result.status === "already-recorded"
      ? [`already recorded: ${result.issue} — no issue created`, `  url:      ${result.issue_url ?? "(none)"}`]
      : result.status === "dry-run"
        ? result.issue
          ? [`would record ${result.issue}`, `  url:      ${result.issue_url}`]
          : [`would create an issue in ${result.repo}`, `  title:    ${result.title}`, `  body:     ${result.bodyBytes} bytes`]
        : [`${result.status}: ${result.issue}`, `  url:      ${result.issue_url}`]
  lines.splice(1, 0, `  artefact: ${result.artefactDir}`)
  if (result.status === "created" || result.status === "recorded") lines.push(`  recorded in ${result.artefactDir}/.weave.yaml`)
  for (const episode of result.episodes) {
    lines.push(
      `  woven into ${episode.number !== undefined ? `episode ${episode.number}` : episode.path}: carry the issue there with \`inquiry-weave relate --artefact ${result.artefact} --episode ${episode.number ?? episode.path}\`, or Sync in the episode room`,
    )
  }
  emit(context, result, lines)
  return 0
}

function openedLine(label: string, opened: OpenedIssue): string {
  const ref = opened.issue ?? "(not yet created)"
  const url = opened.issue_url ? ` ${opened.issue_url}` : ""
  const labels = opened.labels.length ? ` labels: ${opened.labels.join(", ")}` : ""
  const size = opened.bodyChars !== undefined ? ` · ${opened.bodyChars} chars` : ""
  return `  ${label} ${ref} [${opened.state}]${url}${labels}${size}${opened.title ? ` — ${opened.title}` : ""}`
}

/** What a landing left owed, or undefined when it pushed. */
function owedLanding(name: string, landing: LandPathsResult | null | undefined): string | undefined {
  if (!landing) return undefined
  if (landing.push.state === "pushed" || landing.push.state === "would-push") return undefined
  return `${name}: commit ${landing.commit.state}, push ${landing.push.state} — ${landing.push.observed}`
}

function openLines(result: OpenInquiryResult): string[] {
  const episode = result.episode
  const issues = [
    result.inquiry.issue && `inquiry ${result.inquiry.issue}`,
    result.actions?.issue && `actions ${result.actions.issue}`,
  ].filter(Boolean)
  const lines = [
    `${result.dryRun ? "would open" : "opened"}: ${result.artefact}`,
    `  woven:    ${result.woven ?? "a new episode"}${issues.length ? ` <- ${issues.join(", ")}` : ""}${result.dryRun ? " (dry run: nothing written)" : ""}`,
    `  episode:  ${result.woven ? `${result.woven} ` : ""}${episode.name ?? episode.ref} [${episode.source}]`,
    openedLine("inquiry: ", result.inquiry),
    ...(result.actions ? [openedLine("actions: ", result.actions)] : []),
  ]
  const door = result.weave?.inquiry ?? result.mint?.inquiry ?? undefined
  if (door) {
    lines.push(`  weave:    ${door.related.dryRun ? "would relate" : "related"}, ${door.synced.status} (${door.synced.manifest.file_count} files)`)
    if (door.registered) lines.push(`  wheel:    registered ${door.registered.registered.length} weave(s)`)
    if (door.registerError) lines.push(`  wheel:    not registered — ${door.registerError}`)
  }
  if (result.mint) lines.push(`  episode registration: ${result.mint.registration.state}`)
  const chronicle = result.weave?.landing?.landing ?? result.mint?.landing ?? undefined
  if (chronicle) {
    const commit =
      chronicle.commit.sha ??
      (/already committed/.test(chronicle.commit.observed) ? "already committed" : chronicle.commit.state)
    lines.push(`  chronicle: ${commit}, push ${chronicle.push.state}`)
  }
  lines.push(`  shelf:    ${result.shelf.state}${result.shelf.path ? ` ${result.shelf.path}` : ""} — ${result.shelf.observed}`)
  for (const line of result.appended) {
    lines.push(`  ${result.dryRun ? "would append" : "appended"}: ${line}`)
  }
  for (const note of result.notes) lines.push(`  note: ${note}`)
  return lines
}

async function commandOpen(context: CommandContext): Promise<number> {
  const artefact = resolveArtefact(context.env.inquiryRoot, stringFlag(context.flags, "artefact") ?? ".")
  const actionsFile = stringFlag(context.flags, "actions-file")
  const actionsLabels = listFlag(context.flags, "actions-label")
  if (actionsFile !== undefined && actionsLabels.length === 0) {
    throw new UsageError("--actions-file needs --actions-label: the label naming the actions issue's type (e.g. enhancement)")
  }
  const newEpisode = stringFlag(context.flags, "new-episode")
  const result = await openInquiry({
    env: context.env,
    artefact,
    episode: stringFlag(context.flags, "episode"),
    newEpisode: newEpisode !== undefined ? { title: newEpisode, goal: stringFlag(context.flags, "goal") } : undefined,
    inquiryTitle: stringFlag(context.flags, "title"),
    inquiryLabels: listFlag(context.flags, "label"),
    actions:
      actionsFile !== undefined
        ? {
            body: await readFile(resolve(actionsFile), "utf8"),
            title: stringFlag(context.flags, "actions-title"),
            labels: actionsLabels,
            relation: stringFlag(context.flags, "actions-relation"),
          }
        : undefined,
    land: context.flags.get("no-land") !== true,
    dryRun: context.flags.get("dry-run") === true,
    now: context.now,
    processEnv: context.processEnv,
  })
  const owed = [
    owedLanding("chronicle", result.weave?.landing?.landing ?? result.mint?.landing),
    result.shelf.state === "owed" ? `shelf: ${result.shelf.observed}` : undefined,
  ].filter((line): line is string => line !== undefined)
  emit(context, { ...result, owed }, [...openLines(result), ...owed.map((line) => `  owed: ${line}`)])
  return owed.length === 0 ? 0 : 1
}

/**
 * `research resume --artefact <folder>`: finish a research delivery from its folder alone
 * (jgwill/Miadi#1260). The report is read from the folder and checked against its recorded
 * sha256, then its issue is recorded, found or opened once, and the folder is committed and pushed.
 */
async function commandResearch(context: CommandContext): Promise<number> {
  const action = stringFlag(context.flags, "subcommand")
  if (action !== "resume") throw new UsageError(`research knows 'resume', not '${action ?? ""}'`)
  const artefact = stringFlag(context.flags, "artefact")
  if (!artefact) throw new UsageError("research resume needs --artefact <folder name>")
  const result = await resumeSavedResearch({
    inquiryRoot: context.env.inquiryRoot,
    repo: context.env.repo,
    artefact,
    title: stringFlag(context.flags, "title"),
    dryRun: context.flags.get("dry-run") === true,
    env: context.processEnv,
  })
  const s = result.steps
  emit(context, result, [
    `${result.complete ? "complete" : "incomplete"}: ${result.artefact}`,
    `  saved:     ${s.saved.state} (sha256 ${s.saved.sha256}, ${s.saved.bytes} bytes)`,
    `  issue:     ${s.issue.state}${s.issue.issue ? ` ${s.issue.issue}` : ""}${s.issue.observed ? ` (${s.issue.observed})` : ""}`,
    `  committed: ${s.committed.state}${s.committed.sha ? ` ${s.committed.sha}` : ""}`,
    `  pushed:    ${s.pushed.state}${s.pushed.state === "pushed" ? "" : ` (${s.pushed.observed})`}`,
    `  woven:     ${s.woven.state}`,
    ...(result.next ? [`  next:      ${result.next}`] : []),
  ])
  return result.complete || result.steps.saved.state === "would-save" || context.flags.get("dry-run") === true ? 0 : 1
}

/** `land-files -- <file>...`: what a script or a service wrote, landed by the one mechanism (jgwill/Miadi#1229). */
async function commandLandFiles(context: CommandContext): Promise<number> {
  const files = context.operands ?? []
  if (files.length === 0) {
    const result = await landOwed(context.env.chronicleRoot)
    emit(context, result, [
      ...result.finished.map((one) => `landed: ${one.door} (${one.at}): ${one.paths.join(" ")}`),
      ...result.left.map((one) => `owed: ${one.door} (${one.at}): ${one.paths.join(" ")}`),
      ...(result.observed ? [`  ${result.observed}`] : []),
      ...(!result.finished.length && !result.left.length && !result.observed ? ["nothing is owed"] : []),
    ])
    return result.left.length || result.observed ? 1 : 0
  }
  const door = stringFlag(context.flags, "door")?.trim()
  const subject = stringFlag(context.flags, "subject")?.trim()
  if (!door || !subject) throw new UsageError("land-files needs --door <who wrote them> and --subject <text>")
  const landing = await landWritten({
    chronicleRoot: context.env.chronicleRoot,
    files: files.map((file) => resolve(file)),
    door,
    by: stringFlag(context.flags, "by"),
    subject,
    body: stringFlag(context.flags, "body") ?? `Written by ${door}.\n\nRef: jgwill/Miadi#1229`,
  })
  const kept = "keptOut" in landing && landing.keptOut ? landing.keptOut.map((path) => `  never committed: ${path}`) : []
  emit(context, landing, [landing.state === "landed" ? `landed${landing.sha ? ` ${landing.sha}` : ""}` : `${landing.state}: ${landing.observed}`, ...kept])
  return landing.state === "landed" ? 0 : 1
}

function uncommittedLine(file: UncommittedFile): string {
  const since = file.since ? file.since.slice(0, 16).replace("T", " ") : "deleted         "
  return `  ${since}  ${file.state.padEnd(8)}${file.staged ? " staged" : ""}  ${(file.account ?? "").padEnd(4)}  ${file.path}`
}

async function commandUncommitted(context: CommandContext): Promise<number> {
  const report = await listUncommitted(context.env.chronicleRoot)
  const claimed = new Map<string, UncommittedFile[]>()
  for (const file of report.files) if (file.door) claimed.set(file.door, [...(claimed.get(file.door) ?? []), file])
  const nobody = report.files.filter((file) => !file.door)
  emit(context, report, [
    `${report.files.length} uncommitted in ${report.gitRoot}, ${report.unpushed ?? "?"} commits to push (times in UTC)`,
    ...[...claimed].flatMap(([door, files]) => [`owed by ${door}${files[0].owed?.observed ? `: ${files[0].owed.observed}` : ""}`, ...files.map(uncommittedLine)]),
    ...(nobody.length ? ["claimed by no door", ...nobody.map(uncommittedLine)] : []),
    ...report.toPush.map((one) => `committed, to push: ${one.door} (${one.at}): ${one.paths.join(" ")}`),
    ...report.unread.map((folder) => `not readable from this account: ${folder}`),
  ])
  return 0
}

const COMMANDS: Record<string, (context: CommandContext) => Promise<number>> = {
  relate: commandRelate,
  issue: commandIssue,
  open: commandOpen,
  weave: commandPromote,
  promote: commandPromote,
  inquire: commandInquire,
  sync: commandSync,
  status: commandStatus,
  register: commandRegister,
  lineage: commandLineage,
  audience: commandAudience,
  catalog: commandCatalog,
  resolve: commandResolve,
  terminal: commandTerminal,
  stories: commandStories,
  skill: commandSkill,
  research: commandResearch,
  "land-files": commandLandFiles,
  uncommitted: commandUncommitted,
}

/** Read, or done, wherever one stands: they name no episode, or their address says whose it is. */
const NEEDS_NO_UNIVERSE = new Set(["skill", "stories", "issue", "research", "resolve"])
/** They write in the memory store, which the Miadi Chronicle alone has today. */
const NEEDS_MEMORY = new Set(["register", "open", "audience"])
const READS_ONLY = new Set(["status", "catalog", "uncommitted"])

/** What a command says about the universe it is in. */
function universeOf(command: string, flags: ParsedArgs["flags"], processEnv: NodeJS.ProcessEnv): Pick<WeaveEnvOptions, "universe" | "series" | "write"> {
  const universe = stringFlag(flags, "universe")
  const series = stringFlag(flags, "series")
  const host = hostUniverses(processEnv)
  if (NEEDS_NO_UNIVERSE.has(command)) return { universe: host.universes[0]!.name, series: FIRST_UNIVERSE.series.id, write: false }
  // `catalog --series <name>` has always been the name its manifest is given.
  if (command === "catalog" && universe === undefined && host.named === 1) return { write: false }
  return { universe, series, write: !READS_ONLY.has(command) }
}

/** The universes of this host, and which one a command run here would be in. */
async function runUniverses(flags: ParsedArgs["flags"], processEnv: NodeJS.ProcessEnv, out: CliStreams["stdout"]): Promise<number> {
  const host = hostUniverses(processEnv)
  let here: { universe: string; series: string; by: string } | { refused: string }
  try {
    const place = resolveUniverse({ universe: stringFlag(flags, "universe"), series: stringFlag(flags, "series"), write: false }, processEnv, host)
    here = { universe: place.universe.name, series: place.series.id, by: place.by }
  } catch (error) {
    if (!(error instanceof UniverseError)) throw error
    here = { refused: error.message }
  }
  if (flags.get("json") === true) out.write(`${JSON.stringify({ ...host, here }, null, 2)}\n`)
  else {
    const lines = host.universes.flatMap((one) => [
      `${one.name}: ${one.title}${one.first ? " (the first one)" : ""}, read by ${one.readers === "members" ? "the people with a place in it" : "everyone signed in"}`,
      ...one.series.map((series) => `  ${series.id}: ${series.title}, ${series.state}, ${series.folder}`),
    ])
    lines.push("refused" in here ? `here: ${here.refused}` : `here: ${here.universe}, series ${here.series} (${here.by})`)
    lines.push(...host.problems.map((problem) => `not read: ${problem}`))
    out.write(`${lines.join("\n")}\n`)
  }
  return host.problems.length > 0 ? 1 : 0
}

export async function runCli(argv: string[], options: RunCliOptions = {}): Promise<number> {
  const stdout = options.stdout ?? process.stdout
  const stderr = options.stderr ?? process.stderr
  const processEnv = options.env ?? process.env
  try {
    // `skill` takes one positional action (show|install) and `resolve` takes
    // one positional URI; every other command stays strictly flag-driven, so
    // the extra token is lifted before parsing.
    let effectiveArgv = argv
    let positional: string | undefined
    if (
      (argv[0] === "skill" || argv[0] === "resolve" || argv[0] === "terminal" || argv[0] === "issue" || argv[0] === "research") &&
      argv[1] !== undefined &&
      !argv[1].startsWith("-")
    ) {
      positional = argv[1]
      effectiveArgv = [argv[0], ...argv.slice(2)]
    }
    // `land-files` names its files after `--`, so a name that begins with a dash is a name.
    let operands: string[] | undefined
    if (argv[0] === "land-files" && argv.includes("--")) {
      operands = argv.slice(argv.indexOf("--") + 1)
      effectiveArgv = argv.slice(0, argv.indexOf("--"))
    }
    const { command, flags } = parseArgs(effectiveArgv)
    if (positional !== undefined) flags.set("subcommand", positional)
    if (command === undefined || flags.get("help") === true) {
      stdout.write(USAGE)
      return command === undefined && flags.get("help") !== true && argv.length > 0 ? 2 : 0
    }
    if (command === "universes") return await runUniverses(flags, processEnv, stdout)
    const handler = COMMANDS[command]
    if (!handler) throw new UsageError(`unknown command '${command}'`)
    const context: CommandContext = {
      env: resolveEnv(
        {
          inquiryRoot: stringFlag(flags, "inquiry-root"),
          chronicleRoot: stringFlag(flags, "chronicle-root"),
          repo: stringFlag(flags, "repo"),
          mwUrl: stringFlag(flags, "mw-url"),
          ...universeOf(command, flags, processEnv),
        },
        processEnv,
      ),
      flags,
      processEnv,
      now: options.now ?? (() => new Date()),
      json: flags.get("json") === true,
      out: stdout,
      operands,
    }
    if (NEEDS_MEMORY.has(command) || (command === "lineage" && flags.get("no-wheel") !== true)) {
      refuseWithoutMemory(context.env, `inquiry-weave ${command}`)
    }
    return await handler(context)
  } catch (error) {
    if (
      error instanceof UsageError ||
      error instanceof UniverseError ||
      error instanceof EpisodeResolutionError ||
      error instanceof AmbiguousEpisodeError ||
      error instanceof ArtefactResolutionError
    ) {
      stderr.write(`inquiry-weave: ${error.message}\n`)
      return 2
    }
    if (
      error instanceof WeaveError ||
      error instanceof IssueCreationError ||
      error instanceof LineageError ||
      error instanceof SkillInstallError ||
      error instanceof TerminalMovedError ||
      error instanceof EpisodeServiceError
    ) {
      stderr.write(`inquiry-weave: ${error.message}\n`)
      return 1
    }
    stderr.write(`inquiry-weave: unexpected error: ${(error as Error).stack ?? String(error)}\n`)
    return 1
  }
}

export { parseEpisodeName }
