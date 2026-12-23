"use client"

/**
 * A ceremony's drawings (rispecs/ceremony-drawings/SPEC.md, jgwill/Miadi#1197): the board of the episode's room
 * with the ceremony as its home, where each copied drawing came from, and bringing one in.
 *
 * No hub tells this page what changed, since the loom asks nobody who they are: it asks for the summary while it
 * is in view, and reads the drawings again when their `version` moved.
 */

import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react"
import Link from "next/link"
import { ArrowLeft, ArrowUpRight, BookOpen, CircleCheck, CircleDashed, CircleDot, CircleSlash, Eye, FileInput, FileQuestion, GitCompare, LoaderCircle, MessageSquareOff, Search, Shapes, TriangleAlert, X } from "lucide-react"
import { EpisodeDiagrams } from "@/app/chronicle/components/EpisodeDiagrams"
import { ICON_BUTTON, ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { FONT_MONO, FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"
import type { CeremonyDrawingsView, DrawingSource } from "@/lib/ceremony-drawings"

const POLL_MS = 10_000
const SOUTH_INK = "#ff7b72"
const KIND: Record<string, string> = { machine: "state machine", erd: "data", sequence: "scenario", decision: "decision model" }
const PLACES = { bridgeUrl: null, canvasUrl: null, stage: "default" }
const ICON = { size: 16, strokeWidth: 1.9, "aria-hidden": true, style: { flex: "0 0 auto" } } as const
const SINCE = {
  same: { Icon: CircleCheck, words: "unchanged since", color: PALETTE.textDim },
  changed: { Icon: GitCompare, words: "changed since it was copied", color: PALETTE.accentSoft },
  unreachable: { Icon: FileQuestion, words: "cannot be read from here now", color: PALETTE.faint },
} as const

const day = (iso: string) => (Number.isNaN(Date.parse(iso)) ? "" : new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }))
const card: CSSProperties = { border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 12, background: PALETTE.panel, padding: "14px 16px 16px", marginTop: 18 }
const heading: CSSProperties = { margin: 0, fontSize: 14, fontWeight: 800, color: PALETTE.text }
const cut: CSSProperties = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }

export interface CeremonyDrawingsProps {
  initial: CeremonyDrawingsView
  about: { type: string; at: string }
  open: { full?: string; missing?: string; mark?: { file: string; id: string }; walk?: string }
}

export function CeremonyDrawings({ initial, about, open }: CeremonyDrawingsProps) {
  const [view, setView] = useState(initial)
  const [turnTo, setTurnTo] = useState<{ file: string; nonce: number }>()
  const [lost, setLost] = useState(false)
  const version = useRef(initial.version)
  const api = `/api/ceremony/${encodeURIComponent(initial.ceremony)}/drawings`
  const room = `/ceremony/${encodeURIComponent(initial.ceremony)}`

  const load = useCallback(async () => {
    const r = await fetch(api, { cache: "no-store" })
    if (!r.ok) throw new Error(String(r.status))
    const next = (await r.json()) as CeremonyDrawingsView
    version.current = next.version
    setView(next)
  }, [api])

  useEffect(() => {
    let asking = false
    const ask = async () => {
      if (asking || document.visibilityState !== "visible") return
      asking = true
      try {
        const r = await fetch(`${api}?summary=1`, { cache: "no-store" })
        if (!r.ok) throw new Error(String(r.status))
        const now = (await r.json()) as Pick<CeremonyDrawingsView, "version" | "companion">
        if (now.version !== version.current) await load()
        else setView((v) => (v.companion?.state === now.companion?.state && v.companion?.name === now.companion?.name ? v : { ...v, companion: now.companion }))
        setLost(false)
      } catch {
        setLost(true)
      } finally {
        asking = false
      }
    }
    const timer = setInterval(ask, POLL_MS)
    window.addEventListener("focus", ask)
    document.addEventListener("visibilitychange", ask)
    return () => {
      clearInterval(timer)
      window.removeEventListener("focus", ask)
      document.removeEventListener("visibilitychange", ask)
    }
  }, [api, load])

  const brought = useCallback(async (file: string) => {
    await load()
    setTurnTo({ file, nonce: Date.now() })
    document.getElementById("diagrams")?.scrollIntoView({ block: "start" })
  }, [load])

  const { drawings, episode } = view
  const copied = drawings.filter((d) => d.origin)
  const walk = open.walk ? view.walks.find((w) => w.id === open.walk) : undefined
  return (
    // data-theme: the page is always dark, as the room the board comes from.
    <main data-theme="dark" style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      <div style={{ maxWidth: 1400, margin: "0 auto", padding: "14px 14px 48px" }}>
        <header style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
          <Link href={room} className="miadi-press" style={{ ...ICON_BUTTON, color: PALETTE.accent }} title="Back to the ceremony" aria-label="Back to the ceremony">
            <ArrowLeft {...ICON} />
          </Link>
          <div style={{ minWidth: 0 }}>
            <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Drawings of this ceremony</h1>
            <div className="miadi-facts" style={{ fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.6, color: PALETTE.faint }}>
              <span>{about.type}</span>
              <span suppressHydrationWarning>{day(about.at)}</span>
              {episode && (
                <span>
                  <Link href={`/chronicle/${encodeURIComponent(episode.path)}`} style={{ color: PALETTE.accent, textDecoration: "none", padding: "9px 0" }} title={episode.path}>
                    {episode.number !== undefined ? `Episode ${episode.number}` : "its episode"}
                  </Link>
                </span>
              )}
            </div>
          </div>
        </header>

        {lost && (
          <p role="status" style={{ display: "flex", gap: 8, margin: "12px 0 0", fontSize: 13, color: SOUTH_INK }}>
            <TriangleAlert {...ICON} />What you see may be old: the factory does not answer now. This page keeps asking.
          </p>
        )}

        {!episode ? (
          <Empty text="This ceremony is held outside any episode, and a drawing is kept in an episode's folder." />
        ) : drawings.length === 0 ? (
          <Empty text={open.missing ? `This ceremony holds no drawing named ${open.missing}, and no other.` : "This ceremony holds no drawing yet."} />
        ) : (
          <EpisodeDiagrams
            episode={episode.path}
            drawings={drawings}
            systems={view.systems}
            places={PLACES}
            markedWalks={view.walks.flatMap((w) => (w.mark ? [{ ...w, mark: w.mark }] : []))}
            {...(walk ? { walk: { id: walk.id, at: walk.at, steps: walk.steps } } : {})}
            {...(open.mark ? { mark: open.mark } : {})}
            {...(open.full ? { full: open.full } : {})}
            {...(open.missing && !drawings.some((d) => d.file === open.missing) ? { missing: open.missing } : {})}
            home={{ ceremony: view.ceremony, companion: view.companion, door: `${room}#companion`, closed: view.closed, ...(turnTo ? { turnTo } : {}) }}
          />
        )}

        {copied.length > 0 && (
          <section aria-labelledby="came-from" style={card}>
            <h2 id="came-from" style={heading}>Where they came from</h2>
            <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gap: 8 }}>
              {copied.map((d) => <Origin key={d.file} name={d.name} origin={d.origin!} />)}
            </ul>
          </section>
        )}

        {view.mayWrite && episode && <BringIn api={api} episode={String(episode.number ?? episode.path)} onBrought={brought} />}
      </div>
    </main>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <section aria-label="Drawings" style={{ ...card, display: "flex", gap: 10, color: PALETTE.textDim, fontSize: 14, lineHeight: 1.5 }}>
      <Shapes {...ICON} style={{ flex: "0 0 auto", marginTop: 3, color: PALETTE.faint }} />
      <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{text}</span>
    </section>
  )
}

/** One drawing brought in: its name, its source, and what became of the source since. */
function Origin({ name, origin }: { name: string; origin: NonNullable<CeremonyDrawingsView["drawings"][number]["origin"]> }) {
  const since = SINCE[origin.since]
  const facts = `Copied ${day(origin.copiedAt)}${origin.copiedBy ? ` by ${origin.copiedBy}` : ""}`
  const inside = (
    <>
      <since.Icon {...ICON} color={since.color} />
      <span style={{ minWidth: 0, flex: 1, padding: "4px 0" }}>
        <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: PALETTE.textStrong, overflowWrap: "anywhere" }}>{name}</span>
        <span style={{ display: "block", fontSize: 12, lineHeight: 1.5, color: PALETTE.faint, overflowWrap: "anywhere" }} suppressHydrationWarning>
          {facts} from <span style={{ color: origin.href ? PALETTE.accent : PALETTE.textDim }}>{origin.label}</span>, <span style={{ color: since.color }}>{since.words}</span>
        </span>
      </span>
      {origin.href && <span aria-hidden style={{ ...ICON_BUTTON, color: PALETTE.accent }}><ArrowUpRight {...ICON} /></span>}
    </>
  )
  return (
    <li>
      {origin.href
        ? <Link href={origin.href} className={`${ROW_CLASS} miadi-press`} style={{ ...ROW, textDecoration: "none" }} title={`Open ${origin.label} in its episode`}>{inside}</Link>
        : <div className={ROW_CLASS} style={ROW}>{inside}</div>}
    </li>
  )
}

type Sources = { episode: string; number: number; sources: DrawingSource[] }

/** `598`, a folder's name, or the address of one drawing: which episode to look in, and which drawing it names. */
function asked(text: string): { episode: string; file?: string } {
  const address = /^miadi-chronicle:(?:\/\/)?([^/\s]+)(?:\/diagrams\/([^/\s]+))?$/.exec(text.trim())
  return address ? { episode: address[1]!, ...(address[2] ? { file: address[2] } : {}) } : { episode: text.trim().replace(/^(?:episode|ep)\s*/i, "") }
}

/** An episode, its drawings, the one chosen, what will happen, then the act. */
function BringIn({ api, episode, onBrought }: { api: string; episode: string; onBrought: (file: string) => Promise<void> }) {
  const [open, setOpen] = useState(false)
  const [where, setWhere] = useState(episode)
  const [found, setFound] = useState<Sources | null>(null)
  const [chosen, setChosen] = useState<DrawingSource | null>(null)
  const [as, setAs] = useState("")
  const [busy, setBusy] = useState<"look" | "bring" | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)

  const choose = (source: DrawingSource | null) => {
    setChosen(source)
    setAs(source?.file ?? "")
    setError(null)
  }
  const look = useCallback(async (text: string) => {
    const { episode: named, file } = asked(text)
    if (!named) return
    setBusy("look")
    setError(null)
    setFound(null)
    setChosen(null)
    try {
      const r = await fetch(`${api}/sources?episode=${encodeURIComponent(named)}`, { cache: "no-store" })
      const body = (await r.json()) as Sources & { error?: string }
      if (!r.ok) throw new Error(body.error ?? "The episode did not open")
      setFound(body)
      const source = file ? body.sources.find((s) => s.file === file) : undefined
      if (source) {
        setChosen(source)
        setAs(source.file)
      } else if (file) setError(`Episode ${body.number} holds no ${file}. Its drawings are below.`)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(null)
    }
  }, [api])

  const toggle = () => {
    setDone(null)
    if (!open && !found) void look(where)
    setOpen(!open)
  }
  const bring = async (event: FormEvent) => {
    event.preventDefault()
    if (!chosen || busy) return
    setBusy("bring")
    setError(null)
    try {
      const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ source: chosen.address, as: as.trim() || chosen.file }) })
      const body = (await r.json()) as { file?: string; error?: string; suggested?: string }
      if (!r.ok || !body.file) {
        setError(`${body.error ?? "The drawing was not brought in."}${body.suggested ? ` ${body.suggested} is free: it is written below.` : ""}`)
        if (body.suggested) setAs(body.suggested)
        return
      }
      setDone(body.file)
      setOpen(false)
      setChosen(null)
      await onBrought(body.file)
    } catch {
      setError("The factory did not answer. Look at the drawings above before trying again.")
    } finally {
      setBusy(null)
    }
  }

  const field: CSSProperties = { minWidth: 0, flex: 1, height: 36, boxSizing: "border-box", borderRadius: 9, border: `1px solid ${PALETTE.border}`, background: PALETTE.bg, color: PALETTE.text, padding: "0 10px", fontFamily: FONT_MONO, fontSize: 16 }
  const fact: CSSProperties = { display: "flex", gap: 8, alignItems: "flex-start", fontSize: 13, lineHeight: 1.5, color: PALETTE.textDim }
  return (
    <section aria-labelledby="bring-in" style={{ ...card, ...(open ? { borderColor: PALETTE.accent } : {}) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 id="bring-in" style={heading}>Bring a drawing in</h2>
          <p style={{ margin: "3px 0 0", fontSize: 13, lineHeight: 1.5, color: PALETTE.faint }}>A copy of an episode&apos;s drawing, to work on in this ceremony. The original does not change.</p>
        </div>
        <button type="button" onClick={toggle} aria-expanded={open} className="miadi-press" style={{ ...ICON_BUTTON, color: PALETTE.accent }} title={open ? "Close" : "Choose a drawing"} aria-label={open ? "Close" : "Choose a drawing to bring in"}>
          {open ? <X {...ICON} /> : <FileInput {...ICON} />}
        </button>
      </div>
      {done && <p role="status" style={{ ...fact, margin: "10px 0 0" }}><CircleCheck {...ICON} color="#6cc28a" /><span style={{ overflowWrap: "anywhere" }}>{done} is in this ceremony.</span></p>}

      {open && (
        <div style={{ marginTop: 14, display: "grid", gap: 12 }}>
          <form onSubmit={(e) => { e.preventDefault(); void look(where) }} style={{ display: "grid", gap: 5 }}>
            <label htmlFor="bring-from" style={{ fontSize: 13, color: PALETTE.textDim }}>From episode (its number, or a drawing&apos;s address)</label>
            <span style={{ display: "flex", gap: 8, maxWidth: 560 }}>
              <input id="bring-from" value={where} onChange={(e) => setWhere(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} style={field} />
              <button type="submit" disabled={busy !== null} className="miadi-press" style={{ ...ICON_BUTTON, height: 36, color: PALETTE.accent }} title="Show its drawings" aria-label="Show its drawings"><Search {...ICON} /></button>
            </span>
          </form>

          {busy === "look" && <p role="status" style={{ ...fact, margin: 0 }}><LoaderCircle {...ICON} className="animate-spin motion-reduce:animate-none" />Reading its drawings</p>}
          {error && <p role="alert" style={{ ...fact, margin: 0, color: SOUTH_INK }}><CircleSlash {...ICON} /><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{error}</span></p>}

          {found && (found.sources.length === 0 ? (
            <p style={{ ...fact, margin: 0 }}><Shapes {...ICON} />Episode {found.number} holds no drawing at its root.</p>
          ) : (
            <ul aria-label={`Drawings of Episode ${found.number}`} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
              {found.sources.map((source) => {
                const on = chosen?.address === source.address
                return (
                  <li key={source.address} style={{ minWidth: 0 }}>
                    <button type="button" aria-expanded={on} onClick={() => choose(on ? null : source)} className={`${ROW_CLASS} miadi-press`} title={source.file} aria-label={`${on ? "Leave" : "Choose"} ${source.name}, ${KIND[source.kind] ?? source.kind}`} style={{ ...ROW, width: "100%", textAlign: "left", color: PALETTE.textStrong, ...(on ? { borderColor: PALETTE.accent } : {}) }}>
                      {on ? <CircleDot {...ICON} color={PALETTE.accent} /> : <CircleDashed {...ICON} color={PALETTE.faint} />}
                      <span style={{ ...cut, flex: 1, fontSize: 13 }}>{source.name}</span>
                      <span style={{ flex: "0 0 auto", paddingRight: 8, fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.faint }}>{KIND[source.kind] ?? source.kind}</span>
                    </button>
                    {on && (
                      <form onSubmit={bring} style={{ margin: "8px 0 4px", padding: "12px 12px 12px", border: `1px solid ${PALETTE.accent}`, borderRadius: 10, background: PALETTE.card, display: "grid", gap: 9 }}>
                        <span style={fact}><BookOpen {...ICON} style={{ flex: "0 0 auto", marginTop: 2 }} /><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>Episode {source.number} keeps {source.file} as it is, and this page will say if it changes.</span></span>
                        <span style={fact}><Eye {...ICON} style={{ flex: "0 0 auto", marginTop: 2 }} /><span>The copy is read by the people of this ceremony, and by no visitor.</span></span>
                        <span style={fact}><MessageSquareOff {...ICON} style={{ flex: "0 0 auto", marginTop: 2 }} /><span>The marks stay on the original. The copy starts with none.</span></span>
                        <label htmlFor="bring-as" style={{ fontSize: 13, color: PALETTE.textDim }}>Its name here</label>
                        <span style={{ display: "flex", flexWrap: "wrap", gap: 8, maxWidth: 560 }}>
                          <input id="bring-as" value={as} onChange={(e) => setAs(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} style={{ ...field, flex: "1 1 220px" }} />
                          <button type="submit" disabled={busy !== null} className="miadi-press miadi-filled" style={{ display: "inline-flex", alignItems: "center", gap: 7, height: 36, padding: "0 14px", borderRadius: 9, border: `1px solid ${PALETTE.accent}`, background: PALETTE.accent, color: "#151515", fontSize: 14, fontWeight: 700 }}>
                            {busy === "bring" ? <LoaderCircle {...ICON} className="animate-spin motion-reduce:animate-none" /> : <FileInput {...ICON} />}Bring in
                          </button>
                        </span>
                      </form>
                    )}
                  </li>
                )
              })}
            </ul>
          ))}
        </div>
      )}
    </section>
  )
}
