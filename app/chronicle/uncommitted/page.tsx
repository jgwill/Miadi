"use client"

/**
 * /chronicle/uncommitted — what the chronicle holds that no commit has, since when, and who wrote it
 * (jgwill/Miadi#1229). First what a door of the factory wrote and could not land yet, with the reason:
 * the next landing takes it. Then what no door claims: it stays for the person or the session who
 * wrote it, and nothing commits it for them. For a viewer who may read the API.
 */

import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { ArrowUpRight, ChevronRight, CircleCheck, CircleDashed, FileMinus, FilePen, FilePlus, FolderLock, LoaderCircle, RefreshCw, TriangleAlert, type LucideIcon } from "lucide-react"
import type { UncommittedFile } from "@miadi/inquiry-weave"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { Card } from "../components/Card"
import { ICON_BUTTON, ROW, ROW_CLASS } from "../components/Reference"
import { FONT_MONO, PALETTE } from "../lib/theme"
import { agoWords, groupFiles, splitClaimed, type UncommittedAnswer, type UncommittedGroup } from "../lib/uncommittedGroups"

const STATE: Record<UncommittedFile["state"], { icon: LucideIcon; words: string }> = {
  new: { icon: FilePlus, words: "never committed" },
  changed: { icon: FilePen, words: "changed since its last commit" },
  deleted: { icon: FileMinus, words: "deleted, and the deletion is not committed" },
  conflict: { icon: TriangleAlert, words: "in conflict" },
}
const ICON = { size: 15, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const FACTS = { fontSize: 12, color: PALETTE.faint, fontFamily: FONT_MONO } as const

const when = (since?: string) => (since ? new Date(since).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "")
const files = (n: number) => `${n} file${n === 1 ? "" : "s"}`

function FileLine({ file, now }: { file: UncommittedGroup["files"][number]; now: number }) {
  const { icon: Icon, words } = STATE[file.state]
  return (
    <li style={{ display: "flex", gap: 8, padding: "7px 0", borderTop: `1px solid ${PALETTE.borderSubtle}`, minWidth: 0 }}>
      <span title={words} style={{ color: file.state === "conflict" ? "#ff7b72" : PALETTE.faint, paddingTop: 1 }}>
        <Icon {...ICON} />
        <span className="sr-only">{words}</span>
      </span>
      <span style={{ minWidth: 0, flex: 1 }}>
        <span style={{ display: "block", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{file.name}</span>
        <span className="miadi-facts" style={FACTS}>
          {file.since && <span title={when(file.since)}>{agoWords(file.since, now)}</span>}
          {file.door ? <span>{file.door}</span> : file.account && <span>account {file.account}</span>}
          {file.by && <span>{file.by}</span>}
          {file.staged && <span>staged by someone</span>}
        </span>
        {file.owed?.observed && <span style={{ display: "block", marginTop: 3, fontSize: 12, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{file.owed.observed}</span>}
      </span>
    </li>
  )
}

function Group({ group, now, open }: { group: UncommittedGroup; now: number; open: boolean }) {
  const [shown, setShown] = useState(open)
  const name = group.number === null ? group.folder || "at the root of the checkout" : `Episode ${group.number}`
  const label = `${shown ? "Close" : "Show"} the ${files(group.files.length)} of ${name}`
  return (
    <div>
      <div className={ROW_CLASS} style={ROW}>
        <button type="button" className="miadi-press" onClick={() => setShown(!shown)} aria-expanded={shown} aria-label={label} title={label} style={{ ...ICON_BUTTON, border: "none", marginLeft: -8 }}>
          <ChevronRight {...ICON} style={{ ...ICON.style, transform: shown ? "rotate(90deg)" : undefined }} />
        </button>
        <span style={{ minWidth: 0, flex: 1 }}>
          <span title={group.folder} style={{ display: "block", fontSize: 13.5, fontWeight: 700, color: PALETTE.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{name}</span>
          <span className="miadi-facts" style={FACTS}>
            <span>{files(group.files.length)}</span>
            {group.oldest && <span title={when(group.oldest)}>since {when(group.oldest)}</span>}
          </span>
        </span>
        {group.number !== null && (
          <Link href={`/chronicle/${group.number}`} className="miadi-press" aria-label={`Open Episode ${group.number}`} title={`Open Episode ${group.number}`} style={{ ...ICON_BUTTON, color: PALETTE.accent }}>
            <ArrowUpRight {...ICON} />
          </Link>
        )}
      </div>
      {shown && (
        <ul style={{ listStyle: "none", margin: "0 0 6px", padding: "0 4px 0 12px" }}>
          {group.files.map((file) => <FileLine key={file.path} file={file} now={now} />)}
        </ul>
      )}
    </div>
  )
}

const STACK = { display: "flex", flexDirection: "column", gap: 8 } as const
const SAID = { margin: "0 0 10px", fontSize: 13, lineHeight: 1.5, color: PALETTE.textDim } as const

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
    return { owed: groupFiles(owed), unclaimed: groupFiles(unclaimed), owedCount: owed.length, unclaimedCount: unclaimed.length }
  }, [report])
  const now = report ? Date.parse(report.at) : 0

  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", alignItems: "flex-start", gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Uncommitted files</h1>
            <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: PALETTE.faint }}>What the chronicle holds on this host that no commit has yet.</p>
          </div>
          <button type="button" className="miadi-press" onClick={() => void read()} disabled={reading} aria-label="Read it again" title="Read it again" style={ICON_BUTTON}>
            {reading ? <LoaderCircle {...ICON} className="animate-spin motion-reduce:animate-none" /> : <RefreshCw {...ICON} />}
          </button>
        </header>

        {state.denied && <Card title="Uncommitted files">Reading this list needs read access to this Miadi. <Link href="/me?next=/chronicle/uncommitted" style={{ color: PALETTE.accent }}>Sign in at /me</Link></Card>}
        {state.error && <Card title="Uncommitted files">The list could not be read: {state.error}</Card>}

        {report && (
          <>
            <Card title={`Written by the factory, still to commit: ${shown.owedCount}`} icon={shown.owedCount ? <CircleDashed {...ICON} /> : <CircleCheck {...ICON} />}>
              <p style={SAID}>{shown.owedCount ? "The factory could not commit these when it wrote them. It tries again each time it commits anything." : "The factory has committed everything it wrote."}</p>
              <div style={STACK}>{shown.owed.map((group) => <Group key={group.key} group={group} now={now} open />)}</div>
            </Card>

            {(report.toPush.length > 0 || Boolean(report.unpushed)) && (
              <Card title={`Committed here, not shared yet: ${report.unpushed ?? "unknown"}`} icon={<CircleDashed {...ICON} />}>
                <p style={SAID}>These commits have not reached the other hosts. The factory sends them with its next commit.</p>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {report.toPush.map((one) => (
                    <li key={`${one.at} ${one.paths[0]}`} style={{ padding: "7px 0", borderTop: `1px solid ${PALETTE.borderSubtle}`, fontSize: 12.5, overflowWrap: "anywhere" }}>
                      <span style={{ display: "block", fontFamily: FONT_MONO, color: PALETTE.textDim }}>{one.paths.join(", ")}</span>
                      <span className="miadi-facts" style={FACTS}>
                        <span title={when(one.at)}>{agoWords(one.at, now)}</span>
                        <span>{one.door}</span>
                        {one.by && <span>{one.by}</span>}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            )}

            <Card title={`Written by a session or a person: ${shown.unclaimedCount}`} icon={shown.unclaimedCount ? <CircleDashed {...ICON} /> : <CircleCheck {...ICON} />}>
              <p style={SAID}>{shown.unclaimedCount ? "The factory does not know who wrote these, so it never commits them. They wait for whoever did." : "Nothing is waiting."}</p>
              <div style={STACK}>{shown.unclaimed.map((group) => <Group key={group.key} group={group} now={now} open={false} />)}</div>
            </Card>

            {report.unread.length > 0 && (
              <Card title={`Not readable from here: ${report.unread.length}`} icon={<FolderLock {...ICON} />}>
                <p style={SAID}>The app may not open these folders, so what they hold is not counted above.</p>
                <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {report.unread.map((folder) => <li key={folder} style={{ padding: "7px 0", borderTop: `1px solid ${PALETTE.borderSubtle}`, fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.textDim, overflowWrap: "anywhere" }}>{folder}</li>)}
                </ul>
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  )
}
