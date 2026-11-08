"use client"

/**
 * The decompositions an episode holds, and the form that holds one kept in a
 * repository. A PDE in the episode's own `.pde/` is listed without anyone
 * declaring it; each one opens its page under /pde and carries its address,
 * `miadi-pde:<uuid>` (jgwill/Miadi#778).
 */

import { useCallback, useEffect, useState } from "react"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface PdeView {
  uuid: string
  title?: string
  repo?: string
  path?: string
  commit?: string
  engine?: string
  model?: string
  session?: string
  issue?: string
  relation?: string
  added?: string
  held: "folder" | "declared"
  declared?: "pdes" | "root_pde" | "references"
  stamp?: string
  made?: string
  parent?: string
}

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/pdes`

const ISSUE_RE = /^([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)#(\d+)$/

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

/** `2606101709` → `2026-06-10 17:09`. */
function stampOf(stamp?: string): string | undefined {
  const m = stamp ? /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/.exec(stamp) : null
  return m ? `20${m[1]}-${m[2]}-${m[3]} ${m[4]}:${m[5]}` : undefined
}

/** Where a PDE sits, for a reader: this episode's folder, or a repository path. */
function whereOf(p: PdeView): string {
  if (p.held === "folder") return p.parent ? "decomposed from the one above, in this episode's .pde/" : "in this episode's .pde/"
  if (p.repo) return `${p.repo}:${p.path ?? ""}${p.commit ? ` @ ${p.commit.slice(0, 8)}` : ""}`
  return p.declared === "references" ? "cited in references" : "named in episode.yaml"
}

export function EpisodePdes({ episode }: { episode: string }) {
  const [held, setHeld] = useState<PdeView[] | null>(null)
  const [signedIn, setSignedIn] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [canAdd, setCanAdd] = useState(false)
  const [open, setOpen] = useState(false)
  const [uuid, setUuid] = useState("")
  const [repo, setRepo] = useState("")
  const [path, setPath] = useState("")
  const [commit, setCommit] = useState("")
  const [title, setTitle] = useState("")
  const [issue, setIssue] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { pdes?: PdeView[]; signedIn?: boolean; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setHeld(body.pdes ?? [])
      setSignedIn(body.signedIn !== false)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { hold?: { pde?: boolean } } }) => setCanAdd(body.capabilities?.hold?.pde === true))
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
          pde: uuid.trim(),
          ...(repo.trim() ? { repo: repo.trim() } : {}),
          ...(path.trim() ? { path: path.trim() } : {}),
          ...(commit.trim() ? { commit: commit.trim() } : {}),
          ...(title.trim() ? { title: title.trim() } : {}),
          ...(issue.trim() ? { issue: issue.trim() } : {}),
        }),
      })
      const body = (await r.json().catch(() => ({}))) as { entry?: { title?: string; uuid: string }; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      } else {
        setOutcome({ ok: true, text: `${body.entry?.title ?? body.entry?.uuid.slice(0, 8) ?? "The decomposition"} is held by the episode.` })
        setUuid("")
        setRepo("")
        setPath("")
        setCommit("")
        setTitle("")
        setIssue("")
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
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>decompositions: {error}</div>}
      {held === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the decompositions…</div>}
      {held?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No decomposition in this episode yet.</div>}
      {!signedIn && held !== null && held.length > 0 && (
        <div style={{ fontSize: 12.5, color: PALETTE.muted, marginBottom: 8 }}>Sign in to read what each decomposition is about.</div>
      )}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {held?.map((p) => {
          const issueMatch = p.issue ? ISSUE_RE.exec(p.issue) : null
          const href = p.held === "folder" ? `/pde/${encodeURIComponent(p.uuid)}` : `/api/chronicle/open?uri=${encodeURIComponent(`miadi-pde:${p.uuid}`)}`
          const when = stampOf(p.stamp) ?? (p.made ? p.made.slice(0, 16).replace("T", " ") : undefined)
          return (
            <div
              key={p.uuid}
              id={`pde-${p.uuid}`}
              data-pde-uuid={p.uuid}
              style={{ display: "flex", flexDirection: "column", gap: 4, ...(p.parent ? { marginLeft: 16, paddingLeft: 10, borderLeft: `1px solid ${PALETTE.border}` } : {}) }}
            >
              <a href={href} style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, lineHeight: 1.3 }}>
                ⋔ {p.title ?? p.uuid.slice(0, 8)}
              </a>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
                <span style={{ userSelect: "all" }}>miadi-pde:{p.uuid}</span>
                {when && <span>{when}</span>}
                {(p.engine || p.model) && <span>{[p.engine, p.model].filter(Boolean).join(" · ")}</span>}
                {p.relation && <span>{p.relation}</span>}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, fontSize: 12, color: PALETTE.textDim }}>
                <span>{whereOf(p)}</span>
                {issueMatch && (
                  <a href={`https://github.com/${issueMatch[1]}/issues/${issueMatch[2]}`} target="_blank" rel="noreferrer" style={{ color: PALETTE.textDim }}>
                    {p.issue}
                  </a>
                )}
              </div>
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
          + Hold a decomposition kept in a repository
        </button>
      )}
      {canAdd && open && (
        <form onSubmit={add} style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 7 }}>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            PDE uuid (or miadi-pde:&lt;uuid&gt;)
            <input required value={uuid} onChange={(e) => setUuid(e.target.value)} placeholder="fbb6b3f3-b443-4e1e-b683-a9c5fee54710" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Repository (owner/repo)
            <input value={repo} onChange={(e) => setRepo(e.target.value)} placeholder="jgwill/Miadi" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Its folder, relative to the repository
            <input value={path} onChange={(e) => setPath(e.target.value)} placeholder=".pde/2609301744--fbb6b3f3-…" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Commit (optional)
            <input value={commit} onChange={(e) => setCommit(e.target.value)} placeholder="11063cf" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Title (optional; the decomposition's own primary intent otherwise)
            <input value={title} onChange={(e) => setTitle(e.target.value)} style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Issue (owner/repo#N, optional)
            <input value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="jgwill/Miadi#778" style={input} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy}
              style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
            >
              {busy ? "Holding…" : "Hold the decomposition"}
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
