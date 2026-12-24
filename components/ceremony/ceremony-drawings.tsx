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
import { ArrowLeft, ArrowUpRight, BookOpen, Check, ChevronDown, ChevronRight, CircleCheck, CircleSlash, Eye, FileInput, LoaderCircle, MessageSquareOff, RefreshCw, Search, Shapes, TriangleAlert, X } from "lucide-react"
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
  same: { Icon: CircleCheck, words: "The original has not changed", color: PALETTE.faint, weight: 400 },
  changed: { Icon: RefreshCw, words: "The original changed since it was copied", color: PALETTE.text, weight: 700 },
  unreachable: { Icon: TriangleAlert, words: "The original cannot be read from here now", color: SOUTH_INK, weight: 400 },
} as const

/** A date in the reader's own time. The server does not know their zone, so it says UTC until the page is theirs. */
function When({ iso, hour }: { iso: string; hour?: boolean }) {
  const [here, setHere] = useState(false)
  useEffect(() => setHere(true), [])
  if (Number.isNaN(Date.parse(iso))) return null
  const words = new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", ...(hour ? { hour: "2-digit", minute: "2-digit" } : {}), ...(here ? {} : { timeZone: "UTC" }) })
  return <time dateTime={iso} style={{ whiteSpace: "nowrap" }}>{words}{hour && !here ? " UTC" : ""}</time>
}
const card: CSSProperties = { border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 12, background: PALETTE.panel, padding: "14px 16px 16px", marginTop: 18 }
const heading: CSSProperties = { margin: 0, fontSize: 14, fontWeight: 800, color: PALETTE.text }
const mono: CSSProperties = { fontFamily: FONT_MONO, fontSize: "0.92em", overflowWrap: "anywhere" }
const cut: CSSProperties = { display: "block", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }

export interface CeremonyDrawingsProps {
  initial: CeremonyDrawingsView
  about: { type: string; at: string; intention?: string }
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
            {about.intention && <p style={{ ...cut, margin: "1px 0 0", fontSize: 14, color: PALETTE.textStrong }} title={about.intention}>{about.intention}</p>}
            {/* Flex, so a line breaks between two facts and never inside one. */}
            <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", whiteSpace: "nowrap", fontFamily: FONT_MONO, fontSize: 12, lineHeight: 1.6, color: PALETTE.faint }}>
              <span>{about.type}</span>
              <span><When iso={about.at} hour /></span>
              <span title={view.ceremony}>{view.ceremony.slice(0, 8)}</span>
              {drawings.length > 0 && <span>{drawings.length} drawing{drawings.length === 1 ? "" : "s"}</span>}
              {episode && (
                <span>
                  <Link href={`/chronicle/${encodeURIComponent(episode.path)}`} className="miadi-press" style={{ color: PALETTE.accent, textDecoration: "none", padding: "9px 4px", margin: "-9px -4px" }} title={episode.path}>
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
            home={{ ceremony: view.ceremony, companion: view.companion, door: `${room}#companion`, closed: view.closed, ...(about.intention ? { about: about.intention } : {}), ...(turnTo ? { turnTo } : {}) }}
          />
        )}

        {copied.length > 0 && (
          <section aria-labelledby="came-from" style={card}>
            <h2 id="came-from" style={heading}>Where they came from</h2>
            <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8, maxWidth: 760 }}>
              {copied.map((d) => <Origin key={d.file} name={d.name} origin={d.origin!} />)}
            </ul>
          </section>
        )}

        {view.mayWrite && episode && <BringIn api={api} episode={String(episode.number ?? episode.path)} first={initial.drawings.length === 0} onBrought={brought} />}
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

/** One drawing brought in: what became of its source, its name, and where it was copied from. */
function Origin({ name, origin }: { name: string; origin: NonNullable<CeremonyDrawingsView["drawings"][number]["origin"]> }) {
  const since = SINCE[origin.since]
  const [from, file] = [origin.label.replace(/, [^,]*$/, ""), /, ([^,]*)$/.exec(origin.label)?.[1]]
  const inside = (
    <>
      <since.Icon {...ICON} color={since.color} />
      <span style={{ minWidth: 0, flex: 1, padding: "5px 0" }}>
        <span style={{ display: "block", fontSize: 13, fontWeight: 700, color: PALETTE.textStrong, overflowWrap: "anywhere" }}>{name}</span>
        <span style={{ display: "block", fontSize: 12, lineHeight: 1.5, color: since.color, fontWeight: since.weight }}>{since.words}</span>
        <span style={{ display: "block", fontSize: 12, lineHeight: 1.5, color: PALETTE.faint, overflowWrap: "anywhere" }}>
          Copied <When iso={origin.copiedAt} />{origin.copiedBy ? ` by ${origin.copiedBy}` : ""} from{" "}
          <span style={{ color: origin.href ? PALETTE.accent : PALETTE.textDim }}>{from}{file && <>, <span style={mono}>{file}</span></>}</span>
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

/** An episode, its drawings, the one chosen, what will happen, then the act. `first`: the ceremony holds none yet, so it stands open. */
function BringIn({ api, episode, first, onBrought }: { api: string; episode: string; first: boolean; onBrought: (file: string) => Promise<void> }) {
  const [open, setOpen] = useState(first)
  const [where, setWhere] = useState(episode)
  const [found, setFound] = useState<Sources | null>(null)
  const [chosen, setChosen] = useState<DrawingSource | null>(null)
  const [as, setAs] = useState("")
  const [busy, setBusy] = useState<"look" | "bring" | null>(null)
  const [unfound, setUnfound] = useState<string | null>(null)
  /** Why it was not brought in, beside the act, and a name that is free. */
  const [refused, setRefused] = useState<{ why: string; name?: string; free?: string } | null>(null)
  const [done, setDone] = useState<{ file: string; owed: boolean } | null>(null)
  const door = useRef<HTMLButtonElement>(null)
  const naming = useRef<HTMLInputElement>(null)

  const choose = useCallback((source: DrawingSource | null) => {
    setChosen(source)
    setAs(source?.file ?? "")
    setRefused(null)
  }, [])
  const look = useCallback(async (text: string) => {
    const { episode: named, file } = asked(text)
    if (!named) return
    setBusy("look")
    setUnfound(null)
    setFound(null)
    choose(null)
    try {
      const r = await fetch(`${api}/sources?episode=${encodeURIComponent(named)}`, { cache: "no-store" })
      const body = (await r.json()) as Sources & { error?: string }
      if (!r.ok) throw new Error(body.error ?? "The episode did not open")
      setFound(body)
      // Not over what the person has typed since.
      setWhere((now) => (now === text ? String(body.number) : now))
      if (file) {
        const source = body.sources.find((s) => s.file === file)
        if (source) choose(source)
        else setUnfound(`Episode ${body.number} holds no ${file}. Its drawings are below.`)
      }
    } catch (e) {
      setUnfound((e as Error).message)
    } finally {
      setBusy(null)
    }
  }, [api, choose])

  useEffect(() => {
    if (first) void look(episode)
  }, [first, episode, look])

  const toggle = () => {
    setDone(null)
    if (!open && !found) void look(where)
    setOpen(!open)
  }
  const bring = async (event: FormEvent) => {
    event.preventDefault()
    if (!chosen || busy) return
    const name = as.trim() || chosen.file
    setBusy("bring")
    setRefused(null)
    try {
      const r = await fetch(api, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ source: chosen.address, as: name, expect: chosen.sha256 }) })
      const body = (await r.json()) as { file?: string; error?: string; suggested?: string; landing?: { state: string } }
      if (!r.ok || !body.file) {
        setRefused({ why: body.error ?? "The drawing was not brought in.", ...(body.suggested ? { name, free: body.suggested } : {}) })
        return
      }
      setDone({ file: body.file, owed: body.landing?.state === "owed" })
      setOpen(false)
      choose(null)
      door.current?.focus()
      await onBrought(body.file)
    } catch {
      setRefused({ why: "The factory did not answer. Look at the drawings above before trying again." })
    } finally {
      setBusy(null)
    }
  }

  /** A refused name is refused while it is the one written. */
  const refusal = refused && (!refused.name || refused.name === (as.trim() || chosen?.file)) ? refused : null
  const field: CSSProperties = { minWidth: 0, flex: 1, height: 36, boxSizing: "border-box", borderRadius: 9, border: `1px solid ${PALETTE.border}`, background: PALETTE.bg, color: PALETTE.text, padding: "0 10px", fontFamily: FONT_MONO, fontSize: 16 }
  const fact: CSSProperties = { display: "flex", gap: 8, alignItems: "flex-start", margin: 0, fontSize: 13, lineHeight: 1.5, color: PALETTE.textDim }
  const lead = { ...ICON, style: { flex: "0 0 auto", marginTop: 2 } } as const
  return (
    <section aria-labelledby="bring-in" style={card}>
      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <h2 id="bring-in" style={heading}>Bring a drawing in</h2>
          <p style={{ margin: "3px 0 0", fontSize: 13, lineHeight: 1.5, color: PALETTE.faint }}>A copy of an episode&apos;s drawing, to work on in this ceremony. The original does not change.</p>
        </div>
        <button ref={door} type="button" onClick={toggle} aria-expanded={open} className="miadi-press" style={{ ...ICON_BUTTON, color: open ? PALETTE.textDim : PALETTE.accent }} title={open ? "Close" : "Choose a drawing to bring in"} aria-label={open ? "Close" : "Choose a drawing to bring in"}>
          {open ? <X {...ICON} /> : <FileInput {...ICON} />}
        </button>
      </div>
      {done && (
        <p role="status" style={{ ...fact, marginTop: 10 }}>
          <CircleCheck {...lead} color="#6cc28a" />
          <span style={{ minWidth: 0 }}><span style={mono}>{done.file}</span> is in this ceremony.{done.owed ? " It is kept on the factory's disk, and its commit to the chronicle still waits." : ""}</span>
        </p>
      )}

      {open && (
        <div style={{ marginTop: 14, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 12, maxWidth: 760 }}>
          <form onSubmit={(e) => { e.preventDefault(); void look(where) }} style={{ display: "grid", gap: 5 }}>
            <label htmlFor="bring-from" style={{ fontSize: 13, color: PALETTE.textDim }}>From episode (its number, or a drawing&apos;s address)</label>
            <span style={{ display: "flex", gap: 8 }}>
              <input id="bring-from" value={where} onChange={(e) => setWhere(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} style={field} />
              <button type="submit" disabled={busy !== null} className="miadi-press" style={{ ...ICON_BUTTON, width: 36, height: 36, color: PALETTE.textDim }} title="Show its drawings" aria-label="Show its drawings"><Search {...ICON} /></button>
            </span>
          </form>

          {busy === "look" && <p role="status" style={fact}><LoaderCircle {...lead} className="animate-spin motion-reduce:animate-none" />Reading its drawings</p>}
          {unfound && <p role="alert" style={{ ...fact, color: SOUTH_INK }}><CircleSlash {...lead} /><span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{unfound}</span></p>}

          {found && (found.sources.length === 0 ? (
            <p style={fact}><Shapes {...lead} />Episode {found.number} holds no drawing at its root.</p>
          ) : (
            <ul aria-label={`Drawings of Episode ${found.number}`} style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 8 }}>
              {found.sources.map((source) => {
                const on = chosen?.address === source.address
                const kind = KIND[source.kind] ?? source.kind
                return (
                  <li key={source.address} className={ROW_CLASS} style={{ minWidth: 0, overflow: "hidden", border: `1px solid ${on ? PALETTE.accent : PALETTE.borderMid}`, borderRadius: 10 }}>
                    <button type="button" aria-expanded={on} onClick={() => choose(on ? null : source)} className="miadi-press" aria-label={`${on ? "Close" : "Choose"} ${source.name}, ${kind}, ${source.file}`} style={{ ...ROW, border: "none", borderRadius: 0, width: "100%", textAlign: "left", color: PALETTE.textStrong }}>
                      {on ? <ChevronDown {...ICON} color={PALETTE.textDim} /> : <ChevronRight {...ICON} color={PALETTE.faint} />}
                      <span style={{ minWidth: 0, flex: 1, padding: "5px 0" }}>
                        <span style={{ display: "block", fontSize: 13, fontWeight: 700, overflowWrap: "anywhere" }}>{source.name}</span>
                        <span style={{ display: "block", fontSize: 11.5, lineHeight: 1.5, color: PALETTE.faint, overflowWrap: "anywhere" }}>{kind}, <span style={mono}>{source.file}</span></span>
                      </span>
                    </button>
                    {on && (
                      <form onSubmit={bring} style={{ padding: "11px 12px 12px", borderTop: `1px solid ${PALETTE.borderMid}`, display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 9 }}>
                        <p style={fact}><BookOpen {...lead} /><span style={{ minWidth: 0 }}>Episode {source.number} keeps its drawing as it is, and this page will say if it changes.</span></p>
                        <p style={fact}><Eye {...lead} /><span>The copy is read by the people of this ceremony, and by no visitor.</span></p>
                        <p style={fact}><MessageSquareOff {...lead} /><span>The marks stay on the original. The copy starts with none.</span></p>
                        {refusal && (
                          <div role="alert" style={{ ...fact, color: SOUTH_INK }}>
                            <CircleSlash {...lead} />
                            <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{refusal.name && refusal.why.includes(refusal.name) ? <>{refusal.why.split(refusal.name)[0]}<span style={mono}>{refusal.name}</span>{refusal.why.split(refusal.name).slice(1).join(refusal.name)}</> : refusal.why}</span>
                          </div>
                        )}
                        {refusal?.free && (
                          <button type="button" onClick={() => { setAs(refusal.free!); naming.current?.focus() }} className="miadi-press" style={{ justifySelf: "start", display: "inline-flex", alignItems: "center", gap: 7, minHeight: 36, padding: "4px 12px 4px 10px", borderRadius: 9, border: `1px solid ${PALETTE.border}`, color: PALETTE.accent, fontSize: 13, textAlign: "left" }}>
                            <Check {...ICON} /><span style={{ minWidth: 0 }}>Name it <span style={mono}>{refusal.free}</span></span>
                          </button>
                        )}
                        <label htmlFor="bring-as" style={{ fontSize: 13, color: PALETTE.textDim }}>Its name here</label>
                        <span style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                          <input ref={naming} id="bring-as" value={as} onChange={(e) => setAs(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} style={{ ...field, flex: "1 1 220px" }} />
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
