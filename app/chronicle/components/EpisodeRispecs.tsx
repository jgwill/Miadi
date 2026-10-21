"use client"

/**
 * The RISE specifications an episode holds, addressed `rise://<owner>/<repo>/<path>`,
 * and the form that holds one. A spec opens through the chronicle's open door,
 * which lands on this host's checkout when it has one and on GitHub otherwise
 * (jgwill/Miadi#769, A4).
 */

import { useCallback, useEffect, useState } from "react"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface RispecView {
  ref: string
  title?: string
  commit?: string
  relation?: string
  derived_from?: string
  system?: string
  added?: string
  declared: "rispecs" | "references"
  diagnostic?: string
}

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/rispecs`
const openDoor = (ref: string) => `/api/chronicle/open?uri=${encodeURIComponent(ref)}`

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

function tail(ref: string): string {
  const m = /^rise:\/\/([^/]+)\/([^/]+)\/(.+)$/.exec(ref)
  return m ? `${m[1]}/${m[2]} · ${m[3]}` : ref
}

export function EpisodeRispecs({ episode }: { episode: string }) {
  const [held, setHeld] = useState<RispecView[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [canAdd, setCanAdd] = useState(false)
  const [open, setOpen] = useState(false)
  const [spec, setSpec] = useState("")
  const [title, setTitle] = useState("")
  const [relation, setRelation] = useState("")
  const [derivedFrom, setDerivedFrom] = useState("")
  const [system, setSystem] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { rispecs?: RispecView[]; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setHeld(body.rispecs ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { hold?: { rispec?: boolean } } }) => setCanAdd(body.capabilities?.hold?.rispec === true))
      .catch(() => setCanAdd(false))
  }, [load])

  async function add(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setOutcome(null)
    try {
      const r = await fetch(api(episode), {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          spec: spec.trim(),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(relation.trim() ? { relation: relation.trim() } : {}),
          ...(derivedFrom.trim() ? { derived_from: derivedFrom.trim() } : {}),
          ...(system.trim() ? { system: system.trim() } : {}),
        }),
      })
      const body = (await r.json().catch(() => ({}))) as { entry?: { title?: string; ref: string }; wheel?: { edge?: { state: string } }; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      } else {
        const onWheel = body.wheel?.edge?.state === "pending" ? " The wheel edge is pending." : ""
        setOutcome({ ok: true, text: `${body.entry?.title ?? body.entry?.ref ?? "The spec"} is held by the episode.${onWheel}` })
        setSpec("")
        setTitle("")
        setRelation("")
        setDerivedFrom("")
        setSystem("")
        await load()
      }
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  if (held !== null && held.length === 0 && !canAdd && !error) return null

  return (
    <div>
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>specs: {error}</div>}
      {held === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the specifications…</div>}
      {held?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No specification held by this episode yet.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {held?.map((s) => (
          <div key={s.ref} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-rispec={s.ref}>
            <a href={openDoor(s.commit ? `${s.ref}@${s.commit}` : s.ref)} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, lineHeight: 1.3 }}>
              ▧ {s.title ?? tail(s.ref)}
            </a>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
              <span>{tail(s.ref)}</span>
              {s.commit && <span>@{s.commit.slice(0, 8)}</span>}
              {s.relation && <span>{s.relation}</span>}
              {s.declared === "references" && <span>cited in references</span>}
            </div>
            {(s.derived_from || s.system) && (
              <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, display: "flex", flexDirection: "column", gap: 2 }}>
                {s.derived_from && <span>derived from {s.derived_from}</span>}
                {s.system && <span>system {s.system}</span>}
              </div>
            )}
            {s.diagnostic && <div style={{ fontSize: 10.5, color: PALETTE.faint }}>{s.diagnostic}</div>}
          </div>
        ))}
      </div>

      {canAdd && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ marginTop: 12, padding: "5px 11px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
        >
          + Hold a specification
        </button>
      )}
      {canAdd && open && (
        <form onSubmit={add} style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 7 }}>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Address
            <input required value={spec} onChange={(e) => setSpec(e.target.value)} placeholder="rise://jgwill/Miadi/rispecs/<feature>/SPEC.md@<commit>" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            What this episode does with it (optional, kebab-case)
            <input value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="is-specified-in · revises" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Derived from (a prototype, optional)
            <input value={derivedFrom} onChange={(e) => setDerivedFrom(e.target.value)} placeholder="miadi-prototype:<slug>" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            System drawing (optional)
            <input value={system} onChange={(e) => setSystem(e.target.value)} placeholder="miadi-chronicle://<ep>/diagrams/<name>" style={input} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy}
              style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
            >
              {busy ? "Holding…" : "Hold the spec"}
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
