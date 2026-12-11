import { Github } from "lucide-react"
import { PALETTE } from "@/app/chronicle/lib/theme"

export function ResearchIssueLink({ issue, issueUrl, dark }: { issue?: string; issueUrl?: string; dark?: boolean }) {
  const match = /^https:\/\/github\.com\/([\w-]+\/[\w.-]+)\/issues\/([1-9]\d*)\/?$/i.exec(issueUrl ?? "")
    ?? /^([\w-]+\/[\w.-]+)#([1-9]\d*)$/.exec(issue ?? "")
  if (!match) return null
  const label = `Open GitHub issue ${match[1]}#${match[2]}`
  return (
    <a href={`https://github.com/${match[1]}/issues/${match[2]}`} target="_blank" rel="noreferrer" aria-label={label} title={label} className="miadi-press inline-flex size-9 shrink-0 items-center justify-center rounded-md border border-border text-muted-foreground" style={dark ? { color: PALETTE.textDim, borderColor: PALETTE.borderMid } : undefined}>
      <Github size={16} strokeWidth={1.9} aria-hidden />
    </a>
  )
}
