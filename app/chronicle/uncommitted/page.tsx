"use client"

/**
 * /chronicle/uncommitted — what the chronicle holds that no commit has, since when, and who wrote it
 * (jgwill/Miadi#1229). First what a door of the factory wrote and could not land yet, with the reason:
 * the next landing takes it. Then what no door claims: it stays for the person or the session who
 * wrote it, and nothing commits it for them. For a viewer who may read the API.
 */

import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronRight, CircleCheck, CircleDashed, CircleSlash, FileMinus, FilePen, FilePlus, FolderLock, GitCommitHorizontal, LoaderCircle, LogIn, RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { Card } from "../components/Card"
import { ICON_BUTTON, ROW, ROW_CLASS } from "../components/Reference"
import { FONT_MONO, PALETTE } from "../lib/theme"
import { agoWords, groupFiles, pushFiles, reasonWords, slugWords, splitClaimed, type UncommittedAnswer, type UncommittedGroup } from "../lib/uncommittedGroups"

type Listed = UncommittedGroup["files"][number]
const STATE: Record<Listed["state"] | "committed", { icon: LucideIcon; word: string; words: string }> = {
  new: { icon: FilePlus, word: "new", words: "never committed" },
  changed: { icon: FilePen, word: "changed", words: "changed since its last commit" },
  deleted: { icon: FileMinus, word: "deleted", words: "deleted, and the deletion is not committed" },
  conflict: { icon: TriangleAlert, word: "in conflict", words: "in conflict" },
  committed: { icon: GitCommitHorizontal, word: "committed", words: "committed on this host, not shared yet" },
}
const RED = "#ff7b72"
const ICON = { size: 15, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const FACTS = { fontSize: 12, color: PALETTE.faint, fontFamily: FONT_MONO, overflowWrap: "anywhere" } as const

const day = (since: string) => new Date(since).toLocaleDateString(undefined, { dateStyle: "medium" })
const when = (since: string) => new Date(since).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

function FileLine({ file, now, shared }: { file: Listed; now: number; shared: boolean }) {
  const { icon: Icon, word, words } = STATE[shared ? file.state : "committed"]
  return (
    <li style={{ display: "flex", gap: 8, padding: "7px 0", borderTop: `1px solid ${PALETTE.borderMid}`, minWidth: 0 }}>
      <span title={words} style={{ color: file.state === "conflict" ? RED : PALETTE.faint, paddingTop: 1 }}><Icon {...ICON} /></span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "block", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{file.name}</span>
        <span className="miadi-facts" style={{ ...FACTS, display: "block" }}>
          <span style={file.state === "conflict" ? { color: RED } : undefined}>{word}</span>
          {file.since && <span title={when(file.since)}>{agoWords(file.since, now)}</span>}
          {file.by && <span>{file.by}</span>}
          {file.door ? <span>{file.door}</span> : file.account && <span>account {file.account}</span>}
          {file.staged && <span>staged by someone</span>}
        </span>
        {file.door && (
          <span style={{ display: "flex", gap: 6, marginTop: 3, fontSize: 12, lineHeight: 1.45, color: PALETTE.textDim }}>
            <span style={{ paddingTop: 1 }}>{file.owed?.observed ? <TriangleAlert {...ICON} size={13} /> : <CircleDashed {...ICON} size={13} />}</span>
            <span title={file.owed?.observed} style={{ minWidth: 0, overflowWrap: "anywhere" }}>{file.owed?.observed ? reasonWords(file.owed.observed) : shared ? "no try to commit it has ended yet" : "no try to send it has ended yet"}</span>
          </span>
        )}
      </span>
    </li>
  )
}

/** One episode's files, or one folder's: a row that opens inside its own border. */
function Group({ group, now, open = false, shared = true }: { group: UncommittedGroup; now: number; open?: boolean; shared?: boolean }) {
  const [shown, setShown] = useState(open)
  const inConflict = group.files.some((file) => file.state === "conflict")
  const name = group.number === null ? (group.folder ? `${group.folder}/` : "the root of the checkout") : `Episode ${group.number}`
  const label = `${shown ? "Close" : "Show"} the ${count(group.files.length, "file")} of ${name}`
  return (
    <div className={ROW_CLASS} style={{ border: `1px solid ${shown ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10, minWidth: 0 }}>
      <div style={{ ...ROW, border: "none", paddingLeft: 0 }}>
        <button type="button" className="miadi-press" onClick={() => setShown(!shown)} aria-expanded={shown} aria-label={label} title={group.folder || label} style={{ display: "flex", alignItems: "center", gap: 9, minWidth: 0, flex: 1, minHeight: 40, padding: "2px 0 2px 10px", border: "none", borderRadius: 9, textAlign: "left", color: PALETTE.faint }}>
          <ChevronRight {...ICON} style={{ ...ICON.style, transform: shown ? "rotate(90deg)" : undefined }} />
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 13, color: PALETTE.textDim }}>
              <span style={group.number === null ? { fontFamily: FONT_MONO } : { fontSize: 13.5, fontWeight: 700, color: PALETTE.text }}>{name}</span>
              {group.number !== null && <span style={{ color: PALETTE.textDim3 }}> {slugWords(group.folder)}</span>}
            </span>
            <span className="miadi-facts" style={{ ...FACTS, display: "block", color: PALETTE.textDim3 }}>
              <span>{count(group.files.length, "file")}</span>
              {group.oldest && <span title={when(group.oldest)}>since {day(group.oldest)}</span>}
              {inConflict && <span style={{ color: RED }}><TriangleAlert {...ICON} size={12} style={{ ...ICON.style, display: "inline", verticalAlign: "-2px" }} /> in conflict</span>}
            </span>
          </span>
        </button>
        {group.number !== null && (
          <Link href={`/chronicle/${group.number}`} className="miadi-press" aria-label={`Open Episode ${group.number}`} title={`Open Episode ${group.number}`} style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
            <ArrowUpRight {...ICON} />
          </Link>
        )}
      </div>
      {shown && <ul style={{ listStyle: "none", margin: 0, padding: "0 12px 5px" }}>{group.files.map((file) => <FileLine key={file.path} file={file} now={now} shared={shared} />)}</ul>}
    </div>
  )
}

const STACK = { display: "flex", flexDirection: "column", gap: 8 } as const
const SAID = { margin: 0, fontSize: 13, lineHeight: 1.5, color: PALETTE.textDim } as const

function Listing({ title, icon, said, groups, ...rest }: { title: string; icon: ReactNode; said: string; groups: UncommittedGroup[]; now: number; open?: boolean; shared?: boolean }) {
  return (
    <Card title={title} icon={icon}>
      <div style={STACK}>
        <p style={SAID}>{said}</p>
        {groups.map((group) => <Group key={group.key} group={group} {...rest} />)}
      </div>
    </Card>
  )
}

export default function UncommittedPage() {
  const [report, setReport] = useState<UncommittedAnswer | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string }>({})
  const [reading, setReading] = useState(true)

  const read = useCallback(async () => {
    setReading(true)
    const r = await readApi<UncommittedAnswer>("/api/chronicle/uncommitted")
    if (r.body) setReport(r.body)
    setState({ denied: r.denied, error: r.error })
    setReading(false)
  }, [])
  useEffect(() => void read(), [read])

  const shown = useMemo(() => {
    const { owed, unclaimed } = splitClaimed(report?.files ?? [])
    const pushes = pushFiles(report?.toPush ?? [])
    return { owed, unclaimed, pushes, groups: { owed: groupFiles(owed), unclaimed: groupFiles(unclaimed), pushes: groupFiles(pushes) } }
  }, [report])
  const now = report ? Date.parse(report.at) : 0

  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Uncommitted files</h1>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: PALETTE.faint }}>What this host's chronicle holds that is not committed, or not shared with the other hosts yet.</p>
            <p className="miadi-facts" style={{ ...FACTS, margin: "4px 0 0" }} role="status">
              {report ? <span>read at {new Date(report.at).toLocaleTimeString(undefined, { timeStyle: "short" })}</span> : reading && <span>reading the checkout</span>}
              {report && <span>{count(report.files.length, "file")}</span>}
              {report && report.unread.length > 0 && <span>{count(report.unread.length, "folder")} not readable from here</span>}
            </p>
          </div>
          <button type="button" className="miadi-press" onClick={() => void read()} disabled={reading} aria-label="Read it again" title="Read it again" style={ICON_BUTTON}>
            {reading ? <LoaderCircle {...ICON} className="animate-spin motion-reduce:animate-none" /> : <RefreshCw {...ICON} />}
          </button>
        </header>

        {state.denied && (
          <Card title="Not for this account" icon={<CircleSlash {...ICON} />}>
            <p style={SAID}>Reading this list needs read access to this Miadi.</p>
            <Link href="/me?next=/chronicle/uncommitted" className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, padding: "0 10px", marginTop: 8, border: `1px solid ${PALETTE.border}`, borderRadius: 9, textDecoration: "none", color: PALETTE.accent }}><LogIn {...ICON} /> Sign in</Link>
          </Card>
        )}
        {state.error && <Card title="Not read" icon={<TriangleAlert {...ICON} color={RED} />}><p style={{ ...SAID, overflowWrap: "anywhere" }}>The list could not be read: {state.error}</p></Card>}

        {report && (
          <>
            {shown.owed.length > 0 && (
              <Listing title={`Held by a door: ${shown.owed.length}`} icon={report.landing ? <LoaderCircle {...ICON} className="animate-spin motion-reduce:animate-none" /> : <TriangleAlert {...ICON} color={RED} />} now={now} open groups={shown.groups.owed}
                said={report.landing ? "Doors of the factory wrote these. A commit is under way now: read this again in a moment." : "Doors of the factory wrote these and could not commit them yet. Each new commit tries them again. What stopped a try stands under its file."} />
            )}
            {(shown.pushes.length > 0 || Boolean(report.unpushed)) && (
              <Listing title="Committed on this host" icon={<GitCommitHorizontal {...ICON} />} now={now} shared={false} groups={shown.groups.pushes}
                said={report.unpushed === 0 ? "These were sent to the other hosts. The factory notes it with its next commit." : `Not sent to the other hosts yet: ${report.unpushed === null ? "git does not say how many commits" : count(report.unpushed, "commit")}. The factory's next commit tries to send everything.`} />
            )}
            <Listing title={`Claimed by nobody: ${shown.unclaimed.length}`} icon={shown.unclaimed.length || report.unread.length ? <CircleDashed {...ICON} /> : <CircleCheck {...ICON} />} now={now} groups={shown.groups.unclaimed}
              said={shown.unclaimed.length ? "No door says it wrote these, so nothing commits them. They stay for the person or the session who did." : "No other file is waiting in the folders the app can read."} />

            {report.unread.length > 0 && (
              <Card title={`Not readable from here: ${report.unread.length}`} icon={<FolderLock {...ICON} />}>
                <p style={{ ...SAID, marginBottom: 10 }}>The app may not open these folders, so what they hold is not counted above.</p>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {report.unread.map((folder) => <li key={folder} style={{ padding: "7px 0", borderTop: `1px solid ${PALETTE.borderMid}`, fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{folder}</li>)}
                </ul>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  )
}
