/**
 * `inquiry-weave open` — an artefact folder with no issue becomes an inquiry
 * followed in two issues, woven into an episode, registered, and pushed.
 *
 *   1. the inquiry issue: the folder's documents as its body, labelled `inquiry`;
 *   2. the actions issue: what the inquiry implies, written by whoever read the
 *      folder (a person or an agent — never this package), labelled by its type;
 *   3. both recorded in the artefact's .weave.yaml (`issue`, `related_issues`);
 *   4. the weave into an episode through the episode door: an existing episode
 *      (`weaveEpisodeInquiry`) or a new one (`mintEpisode`) — relate, sync,
 *      register on the wheel, land the vessel files;
 *   5. the artefact folder landed in the shelf's own repository.
 *
 * The episode is the obvious one when nothing names it: the one the artefact is
 * already woven into, else the number its `ep<N>-` prefix carries. Re-running is
 * safe — an issue already recorded is reused, never duplicated.
 */

import { existsSync, realpathSync } from "node:fs"
import { isAbsolute, join, relative } from "node:path"
import type { ArtefactIdentity } from "./artefact.js"
import { EpisodeResolutionError, resolveEpisode, type EpisodeIdentity } from "./episode.js"
import type { WeaveEnv } from "./env.js"
import { landPaths, observeGit, preflightChronicle, type LandPathsResult } from "./git-landing.js"
import { appendToIssueBody, createIssue, GITHUB_ISSUE_BODY_LIMIT } from "./issue.js"
import { issueBodyFromArtefact } from "./issue-content.js"
import {
  mintEpisode,
  resolveDoorContext,
  weaveEpisodeInquiry,
  type MintEpisodeResult,
  type WeaveInquiryResult,
} from "./mint.js"
import {
  newArtefactWeave,
  readArtefactWeave,
  upsertRelatedIssue,
  writeArtefactWeave,
  WeaveError,
  type RelatedIssue,
} from "./weave.js"

export const INQUIRY_LABEL = "inquiry"
export const ACTIONS_KIND = "actions"
export const DEFAULT_ACTIONS_RELATION = "the actions that follow from the inquiry"

export interface OpenActionsInput {
  /** Markdown. A first line `# <title>` is taken as the title and removed from the body. */
  body: string
  title?: string
  /** The issue's type (enhancement, documentation, …). Required: the type is chosen, never defaulted. */
  labels: string[]
  relation?: string
}

export interface OpenInquiryInput {
  env: WeaveEnv
  artefact: ArtefactIdentity
  /** An existing episode (number, epNNN, folder name or path). */
  episode?: string
  /** Mint a new episode with this title instead. */
  newEpisode?: { title: string; goal?: string }
  inquiryTitle?: string
  /** Default: `inquiry`. */
  inquiryLabels?: string[]
  actions?: OpenActionsInput
  /** false: leave both repositories uncommitted. */
  land?: boolean
  dryRun?: boolean
  now?: () => Date
  processEnv?: NodeJS.ProcessEnv
}

export type EpisodeSource = "flag" | "weave" | "prefix" | "new"

export interface OpenedIssue {
  issue?: string
  issue_url?: string
  title: string
  labels: string[]
  /** `created`, `existing` (recorded before, reused), or `would-create`. */
  state: "created" | "existing" | "would-create"
  bodyChars?: number
}

export interface ShelfLanding {
  gitRoot?: string
  path?: string
  state: "landed" | "owed" | "skipped" | "would-land"
  observed: string
  landing?: LandPathsResult
}

export interface OpenInquiryResult {
  artefact: string
  artefactDir: string
  dryRun: boolean
  /** `miadi-chronicle://<N>`, the address both issues name; absent until a new episode is minted. */
  woven?: string
  episode: { source: EpisodeSource; ref: string; number?: number; name?: string }
  inquiry: OpenedIssue
  actions?: OpenedIssue
  /** Lines appended to the issues' bodies, each `<issue>: <line>`, only those a body lacked. */
  appended: string[]
  weave?: WeaveInquiryResult
  mint?: MintEpisodeResult
  shelf: ShelfLanding
  notes: string[]
}

/** The first `# heading` (one hash) of a markdown text, without the hashes. */
export function firstHeading(markdown: string): string | undefined {
  const match = /^#(?!#)[ \t]*(.+?)[ \t#]*$/m.exec(markdown)
  return match?.[1]?.trim() || undefined
}

/** Split `# Title\n\nbody` into its title and the body without that line. */
export function splitTitle(markdown: string): { title?: string; body: string } {
  const text = markdown.replace(/^﻿/, "")
  const match = /^[ \t]*#(?!#)[ \t]*(.+?)[ \t#]*\r?\n/.exec(text)
  if (!match) return { body: text.trim() }
  return { title: match[1].trim(), body: text.slice(match[0].length).trim() }
}

/**
 * Put `bullet` first under the body's `## Related` heading, or add that heading
 * at the end. A body that already names `ref` is returned unchanged.
 */
export function withRelatedFirst(body: string, ref: string, bullet: string): string {
  if (body.includes(ref)) return body
  const heading = /^##[ \t]+Related[^\n]*\n/m.exec(body)
  if (!heading) return `${body.trimEnd()}\n\n## Related\n\n${bullet}\n`
  const at = heading.index + heading[0].length
  const rest = body.slice(at).replace(/^(?:[ \t]*\n)+/, "")
  return `${body.slice(0, at)}\n${bullet}\n${rest}`
}

/** The episode `open` weaves into when none is named, and how it was found. */
export async function resolveOpenEpisode(
  chronicleRoot: string,
  artefact: ArtefactIdentity,
  explicit?: string,
): Promise<{ source: EpisodeSource; identity: EpisodeIdentity }> {
  if (explicit !== undefined) {
    return { source: "flag", identity: await resolveEpisode(chronicleRoot, explicit) }
  }
  const weave = await readArtefactWeave(artefact.dir)
  const woven = weave?.episodes ?? []
  if (woven.length === 1) {
    const path = woven[0].path
    return {
      source: "weave",
      identity: await resolveEpisode(chronicleRoot, isAbsolute(path) ? path : join(chronicleRoot, path)),
    }
  }
  if (woven.length > 1) {
    throw new EpisodeResolutionError(
      `${artefact.name} is woven into ${woven.length} episodes (${woven.map((e) => e.number ?? e.path).join(", ")}) — name one with --episode`,
    )
  }
  const prefixed = /^ep(\d+)-/i.exec(artefact.name)?.[1]
  if (prefixed !== undefined) {
    return { source: "prefix", identity: await resolveEpisode(chronicleRoot, String(Number(prefixed))) }
  }
  throw new EpisodeResolutionError(
    `no episode for ${artefact.name}: it is woven into none and its name carries no ep<N>- prefix — pass --episode <N> or --new-episode <title>`,
  )
}

function onShelf(inquiryRoot: string, artefact: ArtefactIdentity): boolean {
  const shelved = join(inquiryRoot, artefact.name)
  if (!existsSync(shelved)) return false
  try {
    return realpathSync(shelved) === realpathSync(artefact.dir)
  } catch {
    return false
  }
}

function recordedActions(related: RelatedIssue[] | undefined): RelatedIssue | undefined {
  return related?.find((entry) => entry.kind === ACTIONS_KIND)
}

/** Commit and push one artefact folder in the shelf's own repository, path-limited. */
export async function landShelf(
  artefact: ArtefactIdentity,
  subject: string,
  body: string,
  dryRun: boolean,
): Promise<ShelfLanding> {
  const top = await observeGit(artefact.dir, ["rev-parse", "--show-toplevel"])
  if (!top.ok || !top.out) {
    return { state: "skipped", observed: `${artefact.dir} is not inside a git repository: ${top.out}` }
  }
  const gitRoot = top.out
  const path = relative(realpathSync(gitRoot), realpathSync(artefact.dir))
  if (dryRun) {
    return { gitRoot, path, state: "would-land", observed: `would git add -- ${path}, commit "${subject}", push main` }
  }
  const preflight = await preflightChronicle(gitRoot)
  if (!preflight.ok) {
    return { gitRoot, path, state: "owed", observed: preflight.message ?? "the shelf repository is not ready to land" }
  }
  const landing = await landPaths({ gitRoot, paths: [path], subject, body })
  const landed = landing.commit.state !== "owed" || /already committed/.test(landing.commit.observed)
  return {
    gitRoot,
    path,
    state: landed && landing.push.state === "pushed" ? "landed" : "owed",
    observed: `${landing.commit.observed}; ${landing.push.observed}`.replace(/\s*\n\s*/g, " "),
    landing,
  }
}

export async function openInquiry(input: OpenInquiryInput): Promise<OpenInquiryResult> {
  const { env, artefact } = input
  const dryRun = input.dryRun === true
  const processEnv = input.processEnv ?? process.env
  const notes: string[] = []

  if (!onShelf(env.inquiryRoot, artefact)) {
    throw new WeaveError(
      `${artefact.dir} is not on the inquiry shelf ${env.inquiryRoot} — the episode door weaves only artefacts it can find there by name`,
    )
  }
  if (input.actions && input.actions.labels.length === 0) {
    throw new WeaveError("the actions issue needs a label naming its type (--actions-label), e.g. enhancement")
  }

  // ── The episode ──────────────────────────────────────────────────────────
  let source: EpisodeSource
  let identity: EpisodeIdentity | undefined
  if (input.newEpisode) {
    if (input.episode !== undefined) throw new WeaveError("pass --episode or --new-episode, not both")
    source = "new"
  } else {
    const resolved = await resolveOpenEpisode(env.chronicleRoot, artefact, input.episode)
    source = resolved.source
    identity = resolved.identity
  }

  // ── The inquiry issue ────────────────────────────────────────────────────
  const weave = (await readArtefactWeave(artefact.dir)) ?? newArtefactWeave(artefact.dir)
  const inquiryBody = await issueBodyFromArtefact(artefact.dir, identity?.name)
  const inquiryTitle = input.inquiryTitle?.trim() || firstHeading(inquiryBody) || artefact.name
  const inquiryLabels = input.inquiryLabels?.length ? input.inquiryLabels : [INQUIRY_LABEL]
  let inquiry: OpenedIssue
  if (weave.issue) {
    inquiry = { issue: weave.issue, issue_url: weave.issue_url, title: inquiryTitle, labels: [], state: "existing" }
    notes.push(`the inquiry issue was already recorded (${weave.issue}); it was reused, not created`)
  } else if (dryRun) {
    inquiry = { title: inquiryTitle, labels: inquiryLabels, state: "would-create", bodyChars: inquiryBody.length }
    if (inquiryBody.length > GITHUB_ISSUE_BODY_LIMIT) {
      notes.push(`the inquiry body is ${inquiryBody.length} characters; GitHub accepts at most ${GITHUB_ISSUE_BODY_LIMIT}`)
    }
  } else {
    const created = await createIssue({
      title: inquiryTitle,
      body: inquiryBody,
      repo: env.repo,
      labels: inquiryLabels,
      cwd: artefact.dir,
      env: processEnv,
    })
    weave.issue = created.issue
    weave.issue_url = created.issue_url
    await writeArtefactWeave(artefact.dir, weave)
    inquiry = { ...created, title: inquiryTitle, labels: inquiryLabels, state: "created", bodyChars: inquiryBody.length }
  }

  // ── The actions issue ────────────────────────────────────────────────────
  let actions: OpenedIssue | undefined
  const known = recordedActions(weave.related_issues)
  if (known) {
    actions = { issue: known.issue, issue_url: known.issue_url, title: input.actions?.title ?? "", labels: [], state: "existing" }
    if (input.actions) notes.push(`the actions issue was already recorded (${known.issue}); it was reused, not created`)
  } else if (input.actions) {
    const split = splitTitle(input.actions.body)
    const title = input.actions.title?.trim() || split.title
    if (!title) throw new WeaveError("the actions issue needs a title: a first line '# <title>' in its file, or --actions-title")
    const reference = inquiry.issue ?? "(the inquiry issue)"
    const body = withRelatedFirst(split.body, reference, `- ${reference} (the inquiry: the artefact's content, labelled \`${inquiryLabels[0]}\`)`)
    if (dryRun || !inquiry.issue) {
      actions = { title, labels: input.actions.labels, state: "would-create", bodyChars: body.length }
    } else {
      const created = await createIssue({
        title,
        body,
        repo: env.repo,
        labels: input.actions.labels,
        cwd: artefact.dir,
        env: processEnv,
      })
      upsertRelatedIssue(weave, {
        issue: created.issue,
        issue_url: created.issue_url,
        kind: ACTIONS_KIND,
        relation: input.actions.relation?.trim() || DEFAULT_ACTIONS_RELATION,
      })
      await writeArtefactWeave(artefact.dir, weave)
      actions = { ...created, title, labels: input.actions.labels, state: "created", bodyChars: body.length }
    }
  } else {
    notes.push("no actions file was given: only the inquiry issue is opened")
  }

  // ── The episode door: weave (existing) or mint (new) ─────────────────────
  const door = resolveDoorContext(
    { chronicleRoot: env.chronicleRoot, inquiryRoot: env.inquiryRoot, wheelUrl: env.mwUrl, now: input.now },
    processEnv,
  )
  const land = input.land !== false
  let weaveResult: WeaveInquiryResult | undefined
  let mintResult: MintEpisodeResult | undefined
  if (source === "new") {
    const references = [inquiry.issue, actions?.issue].filter((ref): ref is string => ref !== undefined)
    if (dryRun || references.length === 0) {
      notes.push(`would mint a new episode titled "${input.newEpisode!.title}" with the artefact woven in`)
    } else {
      mintResult = await mintEpisode(door, {
        title: input.newEpisode!.title,
        goal: input.newEpisode!.goal?.trim() || `Follow the inquiry ${inquiry.issue}: ${inquiryTitle}`,
        references,
        inquiry: { artefact: artefact.name, issue: inquiry.issue },
        land,
      })
      identity = mintResult.identity
    }
  } else if (!dryRun) {
    weaveResult = await weaveEpisodeInquiry(door, identity!.name, {
      artefact: artefact.name,
      issue: inquiry.issue,
      land,
    })
  }

  // ── Both issues name the episode they are woven into; the inquiry names its actions ──
  const woven = identity?.number !== undefined ? `miadi-chronicle://${identity.number}` : undefined
  const wovenLine = woven ? `Woven into ${woven} (${identity!.name})` : undefined
  // Every issue ends with the same woven line, whatever else its body says: the
  // line is the claim a reader looks for. Only that exact line is never repeated.
  const footers: Array<{ issue?: string; line: string }> = []
  if (wovenLine) footers.push({ issue: inquiry.issue, line: wovenLine })
  if (actions?.issue || actions?.state === "would-create") {
    footers.push({ issue: inquiry.issue, line: `Actions that follow from this inquiry: ${actions.issue ?? "(the actions issue)"}` })
  }
  if (wovenLine && actions) footers.push({ issue: actions.issue, line: wovenLine })
  const appended: string[] = []
  for (const footer of footers) {
    if (dryRun || !footer.issue) {
      appended.push(`${footer.issue ?? "(to create)"}: ${footer.line} (if absent)`)
      continue
    }
    const changed = await appendToIssueBody(footer.issue, footer.line, { cwd: artefact.dir, env: processEnv })
    if (changed) appended.push(`${footer.issue}: ${footer.line}`)
  }

  // ── The shelf's own repository ───────────────────────────────────────────
  const episodeRef = identity?.number !== undefined ? `miadi-chronicle:${identity.number}` : "a new episode"
  const issues = [inquiry.issue && `${inquiry.issue} (inquiry)`, actions?.issue && `${actions.issue} (actions)`].filter(Boolean)
  const subject = `inquiry ${artefact.name}: woven to ${episodeRef}${issues.length ? `, ${issues.join(", ")}` : ""}`
  const commitBody = [
    "Landed by inquiry-weave open.",
    "",
    ...[inquiry.issue, actions?.issue].filter(Boolean).map((ref) => `Ref: ${ref}`),
  ].join("\n")
  const shelf: ShelfLanding = land
    ? await landShelf(artefact, subject, commitBody, dryRun)
    : { state: "skipped", observed: "landing not requested (--no-land)" }

  return {
    artefact: artefact.name,
    artefactDir: artefact.dir,
    dryRun,
    woven,
    episode: {
      source,
      ref: identity ? identity.name : input.newEpisode!.title,
      number: identity?.number,
      name: identity?.name,
    },
    inquiry,
    actions,
    appended,
    weave: weaveResult,
    mint: mintResult,
    shelf,
    notes,
  }
}
