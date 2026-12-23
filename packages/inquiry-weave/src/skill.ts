/**
 * The packaged inquiry-weave skill — the CLI carrying its own teaching.
 *
 * Mirrors the `miaco skill <show|install>` convention: an embedded SKILL.md
 * (plus references) printable with `show` and installable into
 * `.agents/skills/inquiry-weave` with an optional `.claude/skills` symlink.
 * The skill's Kin section declares relates-to edges to sibling CLI skills the
 * same way episodes declare lineage — teachings held in relation.
 */

import { lstatSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs"
import { homedir } from "node:os"
import { dirname, join, relative } from "node:path"

export const SKILL_NAME = "inquiry-weave"

const SKILL_MD = `---
name: inquiry-weave
description: Use inquiry-weave to open an artefact folder as an inquiry (two GitHub issues - the inquiry labelled 'inquiry' and its actions labelled by type - woven into an episode and pushed), relate artefacts and episodes (the three-identity weave), author episode-to-episode lineage edges, build the chronicle catalog, and enumerate the Twine story library (MIADI_STORIES_ROOT).
license: MIT
compatibility: Requires the inquiry-weave CLI from @miadi/inquiry-weave 0.18 or later.
metadata:
  author: Guillaume D. Isabelle
  version: "0.10.1"
  kin:
    - miaco
    - passages
allowed-tools: Bash(inquiry-weave:*)
---

# inquiry-weave — the relational weave CLI

\`inquiry-weave\` records relationships instead of copying content: artefact ↔
episode (the three-identity weave), episode ↔ episode (lineage), and episode ↔
book form (the story library). It relates and syncs; it never generates
inquiry content.

## Status

!\`inquiry-weave --help >/dev/null 2>&1 && echo "inquiry-weave available" || echo "Not installed: npm install -g @miadi/inquiry-weave"\`

## Opening a folder as an inquiry (\`open\`)

Invoked on a folder (\`.\` or a path) that holds documents and no issue yet, the
work is two issues, the weave, and both pushes. Invoking the skill on the folder
is the consent for all of it. Never rename the folder.

1. Read the folder: \`inquiry-weave status --artefact <folder>\`, then every
   document in it.
2. The episode. \`open\` takes the obvious one by itself: the episode the folder
   is already woven into, else the number of its \`ep<N>-\` prefix. When neither
   exists, search \`$MIADI_CHRONICLE_ROOT\` (episode titles, \`labelling/\`,
   \`inquiry/\`, lineage) for the subject and pass \`--episode <N>\`, or
   \`--new-episode "<title>"\` when nothing fits. Only when two episodes are
   equally plausible, ask the person in at most four lines and stop.
3. Write the actions issue into a file outside the folder: a first line
   \`# <title stating what will exist>\`, then Context, Desired State, Action
   Steps, Structural Tension, Related. Context holds what the documents
   establish for the work ahead. A defect of the export itself (a section cut
   off, a formatting fault) is not context and not a step. Every reference is
   \`owner/repo#N\` or \`miadi-chronicle://N\`. The package never writes this
   text; the agent who read the folder does.
4. Label it by its type from the repository's own labels
   (\`gh label list -R <repo>\`): \`enhancement\` for a capability to build,
   \`documentation\`, \`story\`, \`prototype\`, … The inquiry issue is labelled
   \`inquiry\` by the tool.
5. Title the inquiry issue with \`--title\`: the inquiry in plain words. Left out,
   it is the documents' first \`# heading\`, which for an exported conversation is
   often a fragment of the first question.
6. Dry run, then the run:

\`\`\`bash
inquiry-weave open --artefact <folder> --title "<the inquiry>" --actions-file <file> --actions-label <label> --dry-run
inquiry-weave open --artefact <folder> --title "<the inquiry>" --actions-file <file> --actions-label <label>
\`\`\`

7. Exit 0: the inquiry issue (the folder's documents as its body) and the
   actions issue exist and name each other, both end with \`Woven into
   miadi-chronicle://<N>\`, the \`woven:\` line of the output names the episode
   and both issues, \`.weave.yaml\` records them
   (\`issue\`, \`related_issues\`), the episode door related, synced and
   registered the weave and pushed the chronicle, and the folder is committed
   and pushed in the shelf's repository. Exit 1 lists what is owed; run the same
   command again once it is cleared (recorded issues are reused, never doubled).
8. When the shelf is the IAIP repository, finish its production as its
   CLAUDE.md says: \`scripts/ops/iaip-prod-rebuild.sh --pull\`, the health check,
   and the Vercel production build of the pushed commit.
9. Reply with the result and nothing else, in this shape (the address on its
   own so a terminal makes it clickable):

\`\`\`text
<folder> is woven into miadi-chronicle://<N>
- inquiry: <issue url> (inquiry)
- actions: <issue url> (<label>)
- pushed: chronicle <sha>, shelf <sha>
\`\`\`

   What the documents say belongs in the actions issue, not in the reply.

## Lineage authoring (cycle two)

Author an episode-to-episode edge in house style ({episode, path, relation}),
both shores, dry-run first:

\`\`\`bash
inquiry-weave lineage --from <folder|num> --to <folder|num> \\
  --relation "one sentence naming what flows between the rooms" \\
  --kind relates-to --reverse --dry-run
\`\`\`

Drop \`--dry-run\` to write. Rules the tool enforces for you: yaml round-trip
safety (comments, key order, and unknown fields survive), idempotency by
target, never overwriting a non-map \`lineage\`. Rules you enforce: the
relation sentence must read true from BOTH doorways, and verification comes
before the claim — the folder name rendering as a link on the /chronicle
surface is the proof, not the yaml edit. See
\`references/lineage-weaving.md\` for the full teaching.

## Three-identity weave

\`\`\`bash
inquiry-weave relate  --artefact <name|path> --episode <num|name|path> [--issue owner/repo#N]
inquiry-weave inquire (--episode <ref> | --new-episode <slug>) --artefact <path>
                      [--title <text>] [--body <text> | --body-file <path>]
inquiry-weave promote --artefact <name|path> --new-episode <slug> [--title <t>]
inquiry-weave sync    --episode <ref> [--all]
inquiry-weave status  --episode <ref> [--json]
inquiry-weave register --episode <ref> [--dry-run]
\`\`\`

\`inquire --artefact .\` uses the current folder's documents as the issue body,
adds the required \`ep<number>-\` prefix when absent, and can allocate, sync, and
register a new Chronicle episode with \`--new-episode <slug>\`. Prefer \`open\`,
which keeps the folder's name and opens both issues.

\`--artefact .\` names the working directory in every command (before 0.18 it
named the whole shelf in \`relate\`, \`sync\`, \`status\` and \`register\`).

## The two catalogs (cycle three seam)

\`\`\`bash
inquiry-weave catalog [--chronicle-root <dir>] [--series <name>] [--json]
inquiry-weave stories [--stories-root <dir>] [--json]
\`\`\`

The published-story shelf is enumerated from \`MIADI_STORIES_ROOT\` (default
\`/home/mia/Documents/Twine/Stories\`) into a StoryLibraryManifest; episode
identity is parsed from shelf names (\`Episode_040...\`, \`Episode-044-...\`)
and joined onto chronicle entries as their book forms. Identity rule for
published books: IFID first, story name second, never pid — the published
HTML is a render, never a record.

Both subcommands are read-only. \`stories\` prints, on its own line, how many
shelf entries carry no episode number — those are attached to no episode by
\`linkStoryForms\` and are therefore reachable from no episode room. Read that
line as a finding.

**Ownership of the chronicle→book edge.** \`@miadi/episodic-memory-schema\`
declares it; \`@miadi/inquiry-weave\` enumerates and relates it and never
authors a story; \`packages/passages\` derives a book from a vessel; the
\`/chronicle\` surface renders it and scrapes nothing.

## Environment

\`MIADI_CHRONICLE_ROOT\` (chronicle corpus) · \`MIADI_INQUIRY_DIR\` (artefact
vessels) · \`MIADI_STORIES_ROOT\` (Twine shelf) · \`MIADI_CHRONICLE_MW_URL\`
(medicine wheel — read before the legacy \`MW_API_URL_OVERRIDE\` /
\`MW_API_URL\`). Flags \`--chronicle-root\` / \`--inquiry-root\` override per call.

## Kin (this skill relates to)

- **miaco** — the decomposition ceremony. inquiry-weave records the
  relationships a decomposition discovers; \`miaco skill show\` teaches the
  PDE-tree path that usually precedes a weave.
- **passages / mkepisode** — vessel creation. Episodes are born with
  \`mkepisode\` (never by hand); inquiry-weave then relates what grows in them.
- **the /chronicle surface** — where every edge this tool writes becomes a
  visible link in a room's Lineage card; verification happens there.
- **foundations/twine-ecosystem** (chronicle repo) — the grounded decisions
  (D1–D5) behind the story-library layer and the episode→book cycle.
`

const LINEAGE_WEAVING_MD = `# Lineage weaving — the full teaching

Distilled from the first hand-authored edge (ep001 ↔ ep044, 2026-07-21) and
encoded in \`inquiry-weave lineage\`. The canonical copy lives in the chronicle
repo: ep293's \`lineage-authoring-guidance.md\`.

## Where lineage lives

A block in the episode's \`episode.yaml\` — nothing else. The catalog observes
it; the /chronicle surface renders it.

\`\`\`yaml
lineage:
  continues_from:      # this episode carries a prior episode's teaching forward
    - episode: 1
      path: 2026-05-04-episode-001-the-portal-and-the-tree
      relation: one sentence naming what is carried
  branch_of:           # this episode makes the other's goal another way, and both stay
    - episode: 128
      path: <folder of the first making>
      relation: one sentence naming what this making does differently
  relates_to:          # kinship without succession
    - episode: 44
      path: 2026-06-10-episode-044-teaching-academic-foundations-of-miaco
      relation: one sentence naming the kinship
\`\`\`

## The field grammar

- \`episode:\` — the number (numbers can collide across folders).
- \`path:\` — the folder basename; makes resolution exact. Always include it.
- \`relation:\` — a sentence, not a tag; write it so it still reads true from
  the target's doorway.

## Both-shores discipline

An edge is authored on both episodes, each in its own voice: the later room
says \`continues_from\` (or \`relates_to\`); the earlier answers with
\`relates_to\`. The CLI's \`--reverse\` writes the answering shore.

## Older dialects (observed, not rewritten)

The corpus also speaks \`lineage.prior_episode\` (folder string),
\`lineage.branch_of\` as a single map, authored-null fields, and top-level
\`related_episodes\`. The schema adapter observes them all and dedups against
house-style edges — never rewrite an older claim; add the house-style edge
beside it.

## Verification before the claim

\`\`\`sh
curl -s <chronicle-surface>/chronicle/<earlier-folder> | grep -o "relates to\\|<later-folder>"
curl -s <chronicle-surface>/chronicle/<later-folder>   | grep -o "continues from\\|<earlier-folder>"
\`\`\`

The target's folder name appearing as a link is the proof.

## Commit discipline

Stage the touched \`episode.yaml\` files by name only; the commit body carries
the relation sentence and verification receipts.
`

interface SkillFile {
  relativePath: string
  content: string
}

const SKILL_FILES: SkillFile[] = [
  { relativePath: "SKILL.md", content: SKILL_MD },
  { relativePath: "references/lineage-weaving.md", content: LINEAGE_WEAVING_MD },
]

export class SkillInstallError extends Error {}

export function skillMarkdown(): string {
  return SKILL_MD
}

export interface InstallSkillOptions {
  global?: boolean
  force?: boolean
  /** Create the .claude/skills symlink without prompting (the CLI is non-interactive). */
  claudeSymlink?: boolean
  cwd?: string
  homeDir?: string
}

export interface InstallSkillResult {
  targetDir: string
  files: string[]
  claudeLink?: string
  claudeLinkState: "created" | "exists" | "skipped"
}

function pathState(path: string): "missing" | "present" {
  try {
    lstatSync(path)
    return "present"
  } catch {
    return "missing"
  }
}

/** Install the embedded skill into <base>/.agents/skills/inquiry-weave. */
export function installSkill(options: InstallSkillOptions = {}): InstallSkillResult {
  const base = options.global ? (options.homeDir ?? homedir()) : (options.cwd ?? process.cwd())
  const targetDir = join(base, ".agents", "skills", SKILL_NAME)

  if (pathState(join(targetDir, "SKILL.md")) === "present" && options.force !== true) {
    throw new SkillInstallError(
      `skill already installed at ${targetDir} — pass --force to overwrite`,
    )
  }

  const written: string[] = []
  for (const file of SKILL_FILES) {
    const destination = join(targetDir, file.relativePath)
    mkdirSync(dirname(destination), { recursive: true })
    writeFileSync(destination, file.content, "utf8")
    written.push(destination)
  }

  const result: InstallSkillResult = {
    targetDir,
    files: written,
    claudeLinkState: "skipped",
  }

  if (options.claudeSymlink === true) {
    const linkPath = join(base, ".claude", "skills", SKILL_NAME)
    result.claudeLink = linkPath
    if (pathState(linkPath) === "present") {
      result.claudeLinkState = "exists"
    } else {
      mkdirSync(dirname(linkPath), { recursive: true })
      symlinkSync(relative(dirname(linkPath), targetDir), linkPath, "dir")
      result.claudeLinkState = "created"
    }
  }

  return result
}
