export interface IssueRef {
  owner: string
  repo: string
  number: number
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
