"use client"

/**
 * The episodes this one relates to, each with the words that say why, and the
 * form that adds a relation: pick the other episode, say whether this one
 * continues from it or relates to it, and write why. The lineage door writes
 * episode.yaml, puts the edge and its words on the wheel, and lands the commit.
 * jgwill/Miadi#702.
 */

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import type { ChronicleRelationView } from "../lib/types"
import type { ChronicleLineage } from "../lib/lineageWeb"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { ChronicleWeb } from "./ChronicleWeb"

// The panel is a column of the room: closer bands and less room for arcs than the explorer.
const WEB_LAYOUT = { minWidth: 400, headroom: 90, bandGap: 84, footroom: 84, marginL: 52, marginR: 32 }

export interface LineageCatalogEntry {
  name: string
  number?: number
  title?: string
  date?: string
}

type Field = "relates_to" | "continues_from" | "branch_of"

interface EdgeReport {
  from: string
  to: string
  manifest: { alreadyPresent: boolean; wrote: boolean }
  wheel: { state: string; error?: string }
}

const FIELDS: Array<{ value: Field; label: string; hint: string }> = [
  { value: "relates_to", label: "relates to", hint: "The two episodes speak to each other." },
  { value: "continues_from", label: "continues from", hint: "This episode starts from what the other made, asked or left open." },
  { value: "branch_of", label: "branch of", hint: "This episode makes the other's goal another way, and both stay." },
]

const input: React.CSSProperties = {
  width: "100%",
  padding: "7px 10px",
  borderRadius: 7,
  background: PALETTE.cardAlt,
  border: `1px solid ${PALETTE.border}`,
  color: PALETTE.text,
  fontSize: 12.5,
  fontFamily: "inherit",
}

const label: React.CSSProperties = { fontSize: 11.5, color: PALETTE.faint, display: "flex", flexDirection: "column", gap: 4 }

function episodeLabel(e: LineageCatalogEntry): string {
  return `${e.number !== undefined ? `E${String(e.number).padStart(3, "0")} ` : ""}${e.title ?? e.name}`
}

export function EpisodeLineage({
  episode,
  relations,
  catalog,
  lineage,
}: {
  episode: string
  relations: ChronicleRelationView[]
  catalog: LineageCatalogEntry[]
  /** The chronicle's lineage web, which this panel draws around the episode. */
  lineage?: ChronicleLineage
}) {
  const router = useRouter()
  // The web opens on this episode; a tap on a relative re-centres it, a tap on the ground comes back.
  const [focus, setFocus] = useState(episode)
  const onWeb = useMemo(
    () => Boolean(lineage?.edges.some((e) => e.from === episode || e.to === episode)),
    [lineage, episode],
  )
  const [canAdd, setCanAdd] = useState(false)
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const [target, setTarget] = useState<LineageCatalogEntry | null>(null)
  const [field, setField] = useState<Field>("relates_to")
  const [text, setText] = useState("")
  const [withReverse, setWithReverse] = useState(false)
  const [reverse, setReverse] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  useEffect(() => {
    // The episode door says whether this reader may write, before offering a form that POSTs.
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { hold?: { lineage?: boolean } } }) => setCanAdd(body.capabilities?.hold?.lineage === true))
      .catch(() => setCanAdd(false))
  }, [])

  const self = catalog.find((e) => e.name === episode)
  const related = useMemo(() => new Set(relations.map((r) => r.targetName).filter(Boolean)), [relations])

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    const digits = q.replace(/^e(p)?/, "")
    return catalog
      .filter((e) => e.name !== episode)
      .filter((e) =>
        (/^\d+$/.test(digits) && e.number !== undefined && String(e.number).startsWith(String(Number(digits)))) ||
        (e.title ?? "").toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q),
      )
      .slice(0, 8)
  }, [catalog, episode, query])

  function reset() {
    setQuery("")
    setTarget(null)
    setField("relates_to")
    setText("")
    setWithReverse(false)
    setReverse("")
  }

  async function add(event: React.FormEvent) {
    event.preventDefault()
    if (!ready || !target) return
    setBusy(true)
    setOutcome(null)
    try {
      const r = await fetch(`/api/chronicle/episodes/${encodeURIComponent(episode)}/lineage`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ field, to: target.name, relation: text.trim(), ...(withReverse ? { reverse: reverse.trim() } : {}) }),
      })
      const body = (await r.json().catch(() => ({}))) as { edges?: EdgeReport[]; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
        return
      }
      const edges = body.edges ?? []
      const kept = edges.filter((e) => e.manifest.alreadyPresent)
      const owed = edges.filter((e) => e.wheel.state === "pending")
      const parts = [
        kept.length === edges.length && edges.length
          ? `${episodeLabel(target)} was already related; its words were kept.`
          : `${episodeLabel(target)} is related${withReverse ? ", both ways" : ""}.`,
      ]
      if (owed.length) parts.push(`The wheel is owed: ${owed.map((e) => e.wheel.error ?? e.wheel.state).join("; ")}`)
      setOutcome({ ok: owed.length === 0, text: parts.join(" ") })
      reset()
      setOpen(false)
      router.refresh()
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  const fieldLabel = FIELDS.find((f) => f.value === field)?.label ?? field
  const ready = Boolean(target && text.trim() && (!withReverse || reverse.trim()))

  return (
    <div>
      {relations.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.faint, fontStyle: "italic" }}>No recorded lineage edges.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {relations.map((r, i) => (
          <div key={i} style={{ display: "flex", flexDirection: "column", gap: 3 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
              <span style={{ width: 9, height: 9, borderRadius: 2, background: PALETTE.accent, flex: "none" }} />
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, minWidth: 84 }}>{r.label}</span>
              {r.targetName ? (
                <Link href={`/chronicle/${encodeURIComponent(r.targetName)}`} style={{ fontSize: 12.5, color: PALETTE.textDim }}>
                  {r.targetTitle ?? r.targetName}
                </Link>
              ) : (
                <span style={{ fontSize: 12.5, color: PALETTE.faint }}>episode {r.targetValue}</span>
              )}
            </div>
            {r.text && <div style={{ fontSize: 12, lineHeight: 1.45, color: PALETTE.faint, paddingLeft: 18 }}>{r.text}</div>}
          </div>
        ))}
      </div>

      {lineage && onWeb && (
        <div style={{ marginTop: 14 }}>
          <ChronicleWeb
            lineage={lineage}
            selected={focus}
            onSelect={(name) => setFocus(name ?? episode)}
            defaultView={{ scope: "around" }}
            layout={WEB_LAYOUT}
          />
        </div>
      )}

      {canAdd && !open && (
        <button
          type="button"
          onClick={() => {
            setOpen(true)
            setOutcome(null)
          }}
          style={{ marginTop: 12, padding: "5px 11px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
        >
          + Add related episode
        </button>
      )}

      {canAdd && open && (
        <form onSubmit={add} style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 10, padding: 12, borderRadius: 10, border: `1px solid ${PALETTE.borderMid}`, background: PALETTE.panelAlt }}>
          <div style={label}>
            Which episode
            {target ? (
              <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 10px", borderRadius: 7, border: `1px solid ${PALETTE.accent}`, background: PALETTE.cardAlt }}>
                <span style={{ flex: 1, fontSize: 12.5, color: PALETTE.text }}>{episodeLabel(target)}</span>
                <button type="button" onClick={() => setTarget(null)} style={{ fontSize: 11.5, color: PALETTE.faint, background: "transparent", border: "none", cursor: "pointer", fontFamily: "inherit" }}>
                  change
                </button>
              </div>
            ) : (
              <>
                <input autoFocus value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Number or title, e.g. 39 or twinery" style={input} aria-label="Search episodes" />
                {matches.length > 0 && (
                  <div role="listbox" style={{ display: "flex", flexDirection: "column", border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 7, overflow: "hidden" }}>
                    {matches.map((e) => (
                      <button
                        key={e.name}
                        type="button"
                        role="option"
                        aria-selected={false}
                        onClick={() => {
                          setTarget(e)
                          setQuery("")
                        }}
                        style={{ display: "flex", gap: 8, alignItems: "baseline", textAlign: "left", padding: "7px 10px", background: PALETTE.card, color: PALETTE.textDim, border: "none", borderBottom: `1px solid ${PALETTE.borderFaint}`, cursor: "pointer", fontFamily: "inherit", fontSize: 12.5 }}
                      >
                        <span style={{ flex: 1 }}>{episodeLabel(e)}</span>
                        {related.has(e.name) && <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint }}>already related</span>}
                        {e.date && <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint }}>{e.date}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {query.trim() && matches.length === 0 && <span style={{ fontSize: 11.5, color: PALETTE.faint }}>No episode matches.</span>}
              </>
            )}
          </div>

          <div style={label}>
            How this episode relates to it
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              {FIELDS.map((f) => (
                <button
                  key={f.value}
                  type="button"
                  aria-pressed={field === f.value}
                  onClick={() => setField(f.value)}
                  title={f.hint}
                  style={{ padding: "5px 11px", borderRadius: 999, fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", background: field === f.value ? PALETTE.accent : "transparent", color: field === f.value ? PALETTE.bg : PALETTE.textDim, border: `1px solid ${field === f.value ? PALETTE.accent : PALETTE.border}` }}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <label style={label}>
            Why they are related
            <textarea required value={text} onChange={(e) => setText(e.target.value)} rows={3} placeholder="What this episode takes from the other, or gives it" style={{ ...input, resize: "vertical", lineHeight: 1.45 }} />
          </label>

          {target && (
            <label style={{ fontSize: 12, color: PALETTE.textDim, display: "flex", gap: 7, alignItems: "center" }}>
              <input type="checkbox" checked={withReverse} onChange={(e) => setWithReverse(e.target.checked)} />
              Also relate {episodeLabel(target)} back to this episode
            </label>
          )}
          {target && withReverse && (
            <label style={label}>
              Why, from {episodeLabel(target)}&apos;s side
              <textarea required value={reverse} onChange={(e) => setReverse(e.target.value)} rows={2} style={{ ...input, resize: "vertical", lineHeight: 1.45 }} />
            </label>
          )}

          {target && text.trim() && (
            <div style={{ fontSize: 12, lineHeight: 1.45, color: PALETTE.textDim2, borderLeft: `2px solid ${PALETTE.accent}`, paddingLeft: 9 }}>
              <strong>{self ? episodeLabel(self) : episode}</strong> {fieldLabel} <strong>{episodeLabel(target)}</strong>: {text.trim()}
            </div>
          )}

          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy || !ready}
              style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : ready ? "pointer" : "not-allowed", background: ready ? PALETTE.accent : PALETTE.border, color: ready ? PALETTE.bg : PALETTE.textDim, border: "none", fontFamily: "inherit" }}
            >
              {busy ? "Relating…" : "Add the relation"}
            </button>
            <button
              type="button"
              onClick={() => {
                reset()
                setOpen(false)
              }}
              style={{ padding: "6px 10px", borderRadius: 7, fontSize: 12, background: "transparent", color: PALETTE.faint, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer" }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      {outcome && (
        <div role="status" style={{ marginTop: 10, fontSize: 12.5, color: outcome.ok ? PALETTE.textDim : PALETTE.accentSoft }}>
          {outcome.text}
        </div>
      )}
    </div>
  )
}
