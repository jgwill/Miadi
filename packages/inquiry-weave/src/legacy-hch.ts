/**
 * Best-effort reader for the legacy `.hch/` issue-harness cache.
 *
 * `.hch` is NOT a contract of this package: it is read once to seed
 * `.weave.yaml` when relating a pre-existing artefact, and never written.
 * Its fate (formalize / map / retire) is an open decision — see README.
 *
 * Tolerated shapes:
 *  - correct:   .hch/issue_<N>.env with issue_id / issue_title / issue_url
 *  - V2-era bug: literal .hch/issue_.env, no issue_url line
 *  - fallback:  newest .hch/issue_add__<tlid>.json (gh/REST issue payload)
 */

import { readdir, readFile } from "node:fs/promises"
import { existsSync } from "node:fs"
import { join } from "node:path"

export interface IssueRef {
  owner: string
  repo: string
  number: number
}

export interface LegacyIssueSeed {
  issue?: string
  issue_url?: string
  diagnostics: string[]
}

const ISSUE_URL_PATTERN = /github\.com\/([^/\s]+)\/([^/\s]+)\/issues\/(\d+)/

export function parseIssueRef(ref: string): IssueRef | undefined {
  const match = /^([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+)#(\d+)$/.exec(ref.trim())
  if (!match) return undefined
  return { owner: match[1], repo: match[2], number: Number(match[3]) }
}

export function formatIssueRef(ref: IssueRef): string {
  return `${ref.owner}/${ref.repo}#${ref.number}`
}

export function issueRefFromUrl(url: string): IssueRef | undefined {
  const match = ISSUE_URL_PATTERN.exec(url)
  if (!match) return undefined
  return { owner: match[1], repo: match[2], number: Number(match[3]) }
}

export function issueUrlFromRef(ref: IssueRef): string {
  return `https://github.com/${ref.owner}/${ref.repo}/issues/${ref.number}`
}

function parseEnvLines(content: string): Record<string, string> {
  const values: Record<string, string> = {}
  for (const line of content.split("\n")) {
    const match = /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(line.trim())
    if (!match) continue
    let value = match[2].trim()
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1)
    }
    values[match[1]] = value
  }
  return values
}

export async function readLegacyHch(
  artefactDir: string,
  fallbackRepo?: string,
): Promise<LegacyIssueSeed | undefined> {
  const hchDir = join(artefactDir, ".hch")
  if (!existsSync(hchDir)) return undefined
  const entries = await readdir(hchDir)
  const diagnostics: string[] = []

  const envFiles = entries.filter((name) => /^issue_\d*\.env$/.test(name)).sort()
  let issueId: number | undefined
  for (const name of envFiles) {
    const values = parseEnvLines(await readFile(join(hchDir, name), "utf8"))
    if (values.issue_url) {
      const ref = issueRefFromUrl(values.issue_url)
      if (ref) {
        return { issue: formatIssueRef(ref), issue_url: values.issue_url, diagnostics }
      }
      diagnostics.push(`.hch/${name}: unparseable issue_url ${values.issue_url}`)
    }
    if (values.issue_id && /^\d+$/.test(values.issue_id)) {
      issueId = Number(values.issue_id)
      if (name === "issue_.env") {
        diagnostics.push(
          ".hch/issue_.env found (issue_add_V2-era bug shape, no issue_url recorded)",
        )
      }
    }
  }

  const jsonFiles = entries
    .filter((name) => /^issue_add__.*\.json$/.test(name))
    .sort()
    .reverse()
  for (const name of jsonFiles) {
    let payload: unknown
    try {
      payload = JSON.parse(await readFile(join(hchDir, name), "utf8"))
    } catch {
      diagnostics.push(`.hch/${name}: unreadable JSON, skipped`)
      continue
    }
    const record = payload as { number?: unknown; url?: unknown; html_url?: unknown }
    const url =
      typeof record.url === "string"
        ? record.url
        : typeof record.html_url === "string"
          ? record.html_url
          : undefined
    if (url) {
      const ref = issueRefFromUrl(url)
      if (ref) {
        diagnostics.push(`issue identity recovered from .hch/${name}`)
        return { issue: formatIssueRef(ref), issue_url: url, diagnostics }
      }
    }
    if (issueId === undefined && typeof record.number === "number") issueId = record.number
  }

  if (issueId !== undefined && fallbackRepo) {
    const ref = parseIssueRef(`${fallbackRepo}#${issueId}`)
    if (ref) {
      diagnostics.push(
        `issue_url missing in legacy .hch; repo ${fallbackRepo} assumed from configuration`,
      )
      return {
        issue: formatIssueRef(ref),
        issue_url: issueUrlFromRef(ref),
        diagnostics,
      }
    }
  }

  if (issueId !== undefined) {
    diagnostics.push(`legacy .hch knows issue #${issueId} but no repo could be determined`)
    return { diagnostics }
  }
  return undefined
}
