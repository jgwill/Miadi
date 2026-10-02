"use client"

/**
 * The foundation packets an episode holds, and the form that adds one: a
 * distributed packet (`miadi-foundation:<slug>`, from @miadi/foundations) or a
 * small packet the episode wrote under `foundations/<topic>/`. Holding one
 * records it in episode.yaml with the version read and puts the
 * episode→foundation edge on the wheel. jgwill/Miadi#713.
 */

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface FoundationView {
  slug: string
  source: "package" | "episode"
  version?: string
  title?: string
  path?: string
  relation?: string
  declared: "foundations" | "references"
}

interface Packet {
  slug: string
  title: string
}

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/foundations`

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

function hrefOf(episode: string, f: FoundationView): string {
  return f.source === "episode"
    ? `/chronicle/${encodeURIComponent(episode)}?file=${encodeURIComponent(`${f.path ?? `foundations/${f.slug}`}/README.md`)}`
    : `/foundations/${encodeURIComponent(f.slug)}`
}

export function EpisodeFoundations({ episode }: { episode: string }) {
  const [held, setHeld] = useState<FoundationView[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [canAdd, setCanAdd] = useState(false)
  const [open, setOpen] = useState(false)
  const [packets, setPackets] = useState<Packet[]>([])
  const [source, setSource] = useState<"package" | "episode">("package")
  const [slug, setSlug] = useState("")
  const [relation, setRelation] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { foundations?: FoundationView[]; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setHeld(body.foundations ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { mint?: boolean } }) => setCanAdd(body.capabilities?.mint === true))
      .catch(() => setCanAdd(false))
  }, [load])

  useEffect(() => {
    if (!open || packets.length > 0) return
    fetch("/api/foundations", { cache: "no-store" })
      .then((r) => r.json())
      .then((body: { foundations?: Packet[] }) => setPackets(body.foundations ?? []))
      .catch(() => setPackets([]))
  }, [open, packets.length])

  async function add(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setOutcome(null)
    try {
      const r = await fetch(api(episode), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foundation: slug.trim(), source, ...(relation.trim() ? { relation: relation.trim() } : {}) }),
      })
      const body = (await r.json().catch(() => ({}))) as { packet?: { title: string }; wheel?: { edge?: { state: string } }; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      } else {
        const onWheel = body.wheel?.edge?.state === "pending" ? " The wheel edge is pending." : ""
        setOutcome({ ok: true, text: `${body.packet?.title ?? "The packet"} is held by the episode.${onWheel}` })
        setSlug("")
        setRelation("")
        await load()
      }
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>foundations: {error}</div>}
      {held === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the foundations…</div>}
      {held?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No foundation packets in this episode.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {held?.map((f) => (
          <div key={`${f.source}:${f.slug}`} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-foundation-slug={f.slug}>
            <Link href={hrefOf(episode, f)} style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, lineHeight: 1.3 }}>
              ◇ {f.title ?? f.slug}
            </Link>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
              <span>{f.source === "episode" ? `miadi-chronicle:…/foundations/${f.slug}` : `miadi-foundation:${f.slug}`}</span>
              {f.relation && <span>{f.relation}</span>}
              {f.version && <span>v{f.version} read</span>}
              {f.declared === "references" && <span>cited in references</span>}
            </div>
          </div>
        ))}
      </div>

      {canAdd && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ marginTop: 12, padding: "5px 11px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
        >
          + Hold a foundation
        </button>
      )}
      {canAdd && open && (
        <form onSubmit={add} style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 7 }}>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Source
            <select value={source} onChange={(e) => setSource(e.target.value === "episode" ? "episode" : "package")} style={input}>
              <option value="package">A distributed packet (@miadi/foundations)</option>
              <option value="episode">A packet this episode wrote (foundations/&lt;topic&gt;/)</option>
            </select>
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            {source === "package" ? "Packet" : "Topic folder under foundations/"}
            {source === "package" ? (
              <select required value={slug} onChange={(e) => setSlug(e.target.value)} style={input}>
                <option value="">Choose a packet…</option>
                {packets.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.title}
                  </option>
                ))}
              </select>
            ) : (
              <input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="screenwalk-media-type" style={input} />
            )}
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            What this episode uses it for (optional, kebab-case)
            <input value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="grounded-by" style={input} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy}
              style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
            >
              {busy ? "Holding…" : "Hold the foundation"}
            </button>
            <button type="button" onClick={() => setOpen(false)} style={{ padding: "6px 10px", borderRadius: 7, fontSize: 12, background: "transparent", color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer" }}>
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
