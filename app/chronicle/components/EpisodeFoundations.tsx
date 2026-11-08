"use client"

/**
 * The foundation packets an episode holds, and the form that adds one: a
 * distributed packet (`miadi-foundation:<slug>`, from @miadi/foundations) or a
 * small packet the episode wrote under `foundations/<topic>/`. Holding one
 * records it in episode.yaml with the version read and puts the
 * episode→foundation edge on the wheel. A packet the episode wrote is held
 * from its folder until a writer removes it; a writer can change what the
 * episode uses any packet for. jgwill/Miadi#713.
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
  declared: "foundations" | "references" | "folder"
}

interface Packet {
  slug: string
  title: string
}

/** What an episode uses a packet for when nobody said: "Episode grounded-by Foundation". */
const DEFAULT_RELATION = "grounded-by"

const keyOf = (f: { source: string; slug: string }) => `${f.source}:${f.slug}`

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

const smallButton: React.CSSProperties = {
  padding: "2px 8px",
  borderRadius: 6,
  fontSize: 11,
  cursor: "pointer",
  background: "transparent",
  // faint, not muted: 11px text holds 4.5:1 on the card.
  color: PALETTE.faint,
  border: `1px solid ${PALETTE.border}`,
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
  const [topics, setTopics] = useState<Packet[]>([])
  const [source, setSource] = useState<"package" | "episode">("package")
  const [slug, setSlug] = useState("")
  const [relation, setRelation] = useState(DEFAULT_RELATION)
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)
  // One held packet at a time is being re-related or removed.
  const [editing, setEditing] = useState<{ key: string; relation: string } | null>(null)
  const [removing, setRemoving] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { foundations?: FoundationView[]; topics?: Packet[]; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setHeld(body.foundations ?? [])
      setTopics(body.topics ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { hold?: { foundation?: boolean } } }) => setCanAdd(body.capabilities?.hold?.foundation === true))
      .catch(() => setCanAdd(false))
  }, [load])

  useEffect(() => {
    if (!open || packets.length > 0) return
    fetch("/api/foundations", { cache: "no-store" })
      .then((r) => r.json())
      .then((body: { foundations?: Packet[] }) => setPackets(body.foundations ?? []))
      .catch(() => setPackets([]))
  }, [open, packets.length])

  /** One write to the door; the answer's body on success, null after showing the failure. */
  async function send(method: "POST" | "PATCH" | "DELETE", payload: Record<string, unknown>) {
    setBusy(true)
    setOutcome(null)
    try {
      const r = await fetch(api(episode), {
        method,
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })
      const body = (await r.json().catch(() => ({}))) as {
        packet?: { title: string }
        wheel?: { state?: string; edge?: { state: string } }
        message?: string
        error?: string
      }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
        return null
      }
      await load()
      return body
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
      return null
    } finally {
      setBusy(false)
    }
  }

  async function add(event: React.FormEvent) {
    event.preventDefault()
    const body = await send("POST", { foundation: slug.trim(), source, ...(relation.trim() ? { relation: relation.trim() } : {}) })
    if (!body) return
    const onWheel = body.wheel?.edge?.state === "pending" ? " The wheel edge is pending." : ""
    setOutcome({ ok: true, text: `${body.packet?.title ?? "The packet"} is held by the episode.${onWheel}` })
    setSlug("")
    setRelation(DEFAULT_RELATION)
    setOpen(false)
  }

  async function relate(f: FoundationView, next: string) {
    const body = await send("PATCH", { foundation: f.slug, source: f.source, relation: next.trim() })
    if (!body) return
    const onWheel = body.wheel?.edge?.state === "pending" ? " The wheel edge is pending." : ""
    setOutcome({ ok: true, text: `The episode is ${next.trim()} ${f.title ?? f.slug}.${onWheel}` })
    setEditing(null)
  }

  async function remove(f: FoundationView) {
    const body = await send("DELETE", { foundation: f.slug, source: f.source })
    setRemoving(null)
    if (!body) return
    const kept = f.source === "episode" ? ` Its folder stays in foundations/ and can be held again below.` : ""
    const onWheel = body.wheel?.state === "pending" ? " The wheel edge could not be removed yet." : ""
    setOutcome({ ok: true, text: `${f.title ?? f.slug} is no longer held.${kept}${onWheel}` })
  }

  // The packets the episode wrote that it does not hold right now.
  const shown = new Set((held ?? []).map(keyOf))
  const freeTopics = topics.filter((t) => !shown.has(keyOf({ source: "episode", slug: t.slug })))

  return (
    <div>
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>foundations: {error}</div>}
      {held === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the foundations…</div>}
      {held?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No foundation packets in this episode.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {held?.map((f) => (
          <div key={keyOf(f)} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-foundation-slug={f.slug}>
            <Link href={hrefOf(episode, f)} style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, lineHeight: 1.3 }}>
              ◇ {f.title ?? f.slug}
            </Link>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
              <span>{f.source === "episode" ? `miadi-chronicle:…/foundations/${f.slug}` : `miadi-foundation:${f.slug}`}</span>
              {f.relation && <span>{f.relation}</span>}
              {f.version && <span>v{f.version} read</span>}
              {f.declared === "references" && <span>cited in references</span>}
              {f.declared === "folder" && <span>found in foundations/</span>}
            </div>
            {canAdd && editing?.key === keyOf(f) && (
              <form
                onSubmit={(e) => {
                  e.preventDefault()
                  void relate(f, editing.relation)
                }}
                style={{ display: "flex", gap: 6, alignItems: "center" }}
              >
                <input
                  required
                  autoFocus
                  aria-label="What this episode uses it for"
                  value={editing.relation}
                  onChange={(e) => setEditing({ key: keyOf(f), relation: e.target.value })}
                  style={{ ...input, padding: "4px 8px", fontSize: 12 }}
                />
                <button type="submit" disabled={busy} style={{ ...smallButton, color: PALETTE.accent, borderColor: PALETTE.accent, cursor: busy ? "wait" : "pointer" }}>
                  Save
                </button>
                <button type="button" onClick={() => setEditing(null)} style={smallButton}>
                  Cancel
                </button>
              </form>
            )}
            {canAdd && removing === keyOf(f) && (
              <div style={{ display: "flex", gap: 6, alignItems: "center", fontSize: 12, color: PALETTE.textDim }}>
                <span>{f.source === "episode" ? "Stop holding it? The folder stays." : "Stop holding it?"}</span>
                <button type="button" disabled={busy} onClick={() => void remove(f)} style={{ ...smallButton, color: PALETTE.accentSoft, cursor: busy ? "wait" : "pointer" }}>
                  Remove
                </button>
                <button type="button" onClick={() => setRemoving(null)} style={smallButton}>
                  Keep
                </button>
              </div>
            )}
            {canAdd && editing?.key !== keyOf(f) && removing !== keyOf(f) && (
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  onClick={() => {
                    setRemoving(null)
                    setEditing({ key: keyOf(f), relation: f.relation ?? DEFAULT_RELATION })
                  }}
                  style={smallButton}
                >
                  Edit relation
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null)
                    setRemoving(keyOf(f))
                  }}
                  style={smallButton}
                >
                  Remove
                </button>
              </div>
            )}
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
            <select
              value={source}
              onChange={(e) => {
                setSource(e.target.value === "episode" ? "episode" : "package")
                setSlug("")
              }}
              style={input}
            >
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
              <select required value={slug} onChange={(e) => setSlug(e.target.value)} style={input}>
                <option value="">
                  {freeTopics.length > 0
                    ? "Choose a topic…"
                    : topics.length > 0
                      ? "Every packet this episode wrote is held"
                      : "This episode wrote no packet under foundations/"}
                </option>
                {freeTopics.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.title === t.slug ? t.slug : `${t.title} (${t.slug})`}
                  </option>
                ))}
              </select>
            )}
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            What this episode uses it for (optional, kebab-case)
            <input value={relation} onChange={(e) => setRelation(e.target.value)} placeholder={DEFAULT_RELATION} style={input} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy || (source === "episode" && freeTopics.length === 0)}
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
