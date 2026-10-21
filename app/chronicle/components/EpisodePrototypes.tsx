"use client"

/**
 * The prototypes an episode holds, and the form that holds one. A reader sees
 * the published address; a viewer who may write also sees the editing address,
 * which comes from the wheel node through the route and never from the
 * manifest (jgwill/Miadi#769, A2; proposal "What an Episode Holds", D2/O9).
 */

import { useCallback, useEffect, useState } from "react"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface PrototypeView {
  id: string
  title?: string
  url: string
  made_with?: string
  source?: string
  commit?: string
  issue?: string
  relation?: string
  reads?: string[]
  added?: string
  declared: "prototypes" | "references"
  /** Present only for a viewer who may write. */
  editor?: string
}

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/prototypes`

const ISSUE_RE = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)#(\d+)$/

/** An editing address a browser opens; an ssh address is shown to copy into a terminal. */
const WEB_RE = /^https?:\/\//i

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

export function EpisodePrototypes({ episode }: { episode: string }) {
  const [held, setHeld] = useState<PrototypeView[] | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [canAdd, setCanAdd] = useState(false)
  const [open, setOpen] = useState(false)
  const [slug, setSlug] = useState("")
  const [title, setTitle] = useState("")
  const [url, setUrl] = useState("")
  const [editor, setEditor] = useState("")
  const [issue, setIssue] = useState("")
  const [relation, setRelation] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { prototypes?: PrototypeView[]; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setHeld(body.prototypes ?? [])
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { hold?: { prototype?: boolean } } }) => setCanAdd(body.capabilities?.hold?.prototype === true))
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
          prototype: slug.trim(),
          url: url.trim(),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(editor.trim() ? { editor: editor.trim() } : {}),
          ...(issue.trim() ? { issue: issue.trim() } : {}),
          ...(relation.trim() ? { relation: relation.trim() } : {}),
        }),
      })
      const body = (await r.json().catch(() => ({}))) as { entry?: { title?: string; id: string }; wheel?: { edge?: { state: string } }; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      } else {
        const onWheel = body.wheel?.edge?.state === "pending" ? " The wheel edge is pending." : ""
        setOutcome({ ok: true, text: `${body.entry?.title ?? body.entry?.id ?? "The prototype"} is held by the episode.${onWheel}` })
        setSlug("")
        setTitle("")
        setUrl("")
        setEditor("")
        setIssue("")
        setRelation("")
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
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>prototypes: {error}</div>}
      {held === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the prototypes…</div>}
      {held?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No prototype made from this episode yet.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {held?.map((p) => {
          const issueMatch = p.issue ? ISSUE_RE.exec(p.issue) : null
          return (
            <div key={p.id} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-prototype-slug={p.id}>
              {p.url ? (
                <a href={p.url} target="_blank" rel="noreferrer" style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, lineHeight: 1.3 }}>
                  ▣ {p.title ?? p.id}
                </a>
              ) : (
                <span style={{ fontSize: 13, fontWeight: 700, color: PALETTE.textDim, lineHeight: 1.3 }}>▣ {p.title ?? p.id}</span>
              )}
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
                <span>miadi-prototype:{p.id}</span>
                {p.relation && <span>{p.relation}</span>}
                {p.made_with && <span>made with {p.made_with}</span>}
                {p.commit && <span>{p.commit.slice(0, 8)}</span>}
                {p.declared === "references" && <span>cited in references</span>}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 12 }}>
                {p.url && (
                  <a href={p.url} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>
                    Open the prototype
                  </a>
                )}
                {p.editor && WEB_RE.test(p.editor) && (
                  <a href={p.editor} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }} data-reach="edit">
                    Edit it
                  </a>
                )}
                {p.editor && !WEB_RE.test(p.editor) && (
                  <span style={{ color: PALETTE.textDim }} data-reach="edit">
                    Edit it at <code style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.accent, userSelect: "all" }}>{p.editor}</code>
                  </span>
                )}
                {issueMatch && (
                  <a href={`https://github.com/${issueMatch[1]}/issues/${issueMatch[2]}`} target="_blank" rel="noreferrer" style={{ color: PALETTE.textDim }}>
                    {p.issue}
                  </a>
                )}
              </div>
              {p.reads && p.reads.length > 0 && (
                <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, display: "flex", flexDirection: "column", gap: 2 }}>
                  {p.reads.map((r) => (
                    <span key={r}>reads {r}</span>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </div>

      {canAdd && !open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{ marginTop: 12, padding: "5px 11px", borderRadius: 7, fontSize: 12, fontWeight: 700, cursor: "pointer", background: "transparent", color: PALETTE.textDim, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit" }}
        >
          + Hold a prototype
        </button>
      )}
      {canAdd && open && (
        <form onSubmit={add} style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 7 }}>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Slug (the node id's tail)
            <input required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="miadi-factory-interface-analysis" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Title
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Miadi Factory Interface Analysis" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Published address (for every reader)
            <input required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…vercel.app/" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Editing address (kept on the node, shown to people who may edit)
            <input value={editor} onChange={(e) => setEditor(e.target.value)} placeholder="https://v0.app/… or mia@gaia:/workspace/repos/…" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Issue (owner/repo#N, optional)
            <input value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="jgwill/Miadi#757" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            What this episode does with it (optional, kebab-case)
            <input value={relation} onChange={(e) => setRelation(e.target.value)} placeholder="is-prototyped-in" style={input} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy}
              style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
            >
              {busy ? "Holding…" : "Hold the prototype"}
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
