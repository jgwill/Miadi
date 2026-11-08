"use client"

/**
 * The tracing resources an episode holds (traces, prompts, sessions, datasets,
 * score configs), by domain, and the form that holds one. A reader sees the
 * domain, the resource, its id and name; a viewer who may manage prompts or
 * traces also sees the provider's page for that kind, which comes from the wheel
 * node through the route and never from the manifest (jgwill/Miadi#769, A3;
 * proposal "What an Episode Holds", C1, D7). The form offers the resources the
 * viewer may hold: a prompt, or every other resource (jgwill/Miadi#830).
 */

import { useCallback, useEffect, useState } from "react"
import { PALETTE, FONT_MONO } from "../lib/theme"
import { Reference, addressOf } from "./Reference"

interface TracingView {
  domain: "ceremony" | "creative" | "eng"
  resource: "trace" | "prompt" | "session" | "dataset" | "score-config"
  id: string
  name?: string
  version?: number
  label?: string
  session?: string
  relation?: string
  backstage?: string[]
  added?: string
  declared: "tracing" | "references"
  /** Present only for a viewer who may write. */
  ui_url?: string
}

const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/tracing`

const DOMAIN_LABEL: Record<TracingView["domain"], string> = { ceremony: "ceremony", creative: "creative", eng: "engineering" }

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

/** The address a held resource is known by: `miadi-tracing:<domain>/<resource>/<id>[@<version>]`. */
function referenceOf(t: TracingView): string {
  return `miadi-tracing:${t.domain}/${t.resource}/${t.id}${t.version !== undefined ? `@${t.version}` : ""}`
}

function shortId(entry: TracingView): string {
  if (entry.resource === "prompt") return entry.id
  return entry.id.length > 16 ? `${entry.id.slice(0, 8)}…${entry.id.slice(-6)}` : entry.id
}

export function EpisodeTracing({ episode }: { episode: string }) {
  const [held, setHeld] = useState<TracingView[] | null>(null)
  const [provider, setProvider] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [holds, setHolds] = useState({ prompt: false, trace: false })
  const canAdd = holds.prompt || holds.trace
  const [open, setOpen] = useState(false)
  const [domain, setDomain] = useState<TracingView["domain"]>("ceremony")
  const [resource, setResource] = useState<TracingView["resource"]>("trace")
  const [id, setId] = useState("")
  const [name, setName] = useState("")
  const [version, setVersion] = useState("")
  const [relation, setRelation] = useState("")
  const [uiUrl, setUiUrl] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { tracing?: TracingView[]; provider?: string; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setHeld(body.tracing ?? [])
      setProvider(body.provider ?? null)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { hold?: { prompt?: boolean; trace?: boolean } } }) => {
        const next = { prompt: body.capabilities?.hold?.prompt === true, trace: body.capabilities?.hold?.trace === true }
        setHolds(next)
        if (next.prompt && !next.trace) setResource("prompt")
      })
      .catch(() => setHolds({ prompt: false, trace: false }))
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
          domain,
          resource,
          id: id.trim(),
          ...(name.trim() ? { name: name.trim() } : {}),
          ...(version.trim() ? { version: version.trim() } : {}),
          ...(relation.trim() ? { relation: relation.trim() } : {}),
          ...(uiUrl.trim() ? { ui_url: uiUrl.trim() } : {}),
        }),
      })
      const body = (await r.json().catch(() => ({}))) as { entry?: { name?: string; id: string }; wheel?: { edge?: { state: string } }; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      } else {
        const onWheel = body.wheel?.edge?.state === "pending" ? " The wheel edge is pending." : ""
        setOutcome({ ok: true, text: `${body.entry?.name ?? body.entry?.id ?? "The resource"} is held by the episode.${onWheel}` })
        setId("")
        setName("")
        setVersion("")
        setRelation("")
        setUiUrl("")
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
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>tracing: {error}</div>}
      {held === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the traces…</div>}
      {held?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No trace or prompt held by this episode yet.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {held?.map((t) => (
          <div key={`${t.domain}/${t.resource}/${t.id}`} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-tracing={`${t.domain}/${t.resource}/${t.id}`}>
            <div style={{ fontSize: 13, fontWeight: 700, color: PALETTE.text, lineHeight: 1.3 }}>
              <span style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.accent, border: `1px solid ${PALETTE.border}`, padding: "1px 6px", borderRadius: 999, marginRight: 8 }}>
                {DOMAIN_LABEL[t.domain]} · {t.resource}
              </span>
              {t.name ?? shortId(t)}
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
              {t.name && <span>{shortId(t)}</span>}
              {t.version !== undefined && <span>v{t.version}</span>}
              {t.label && <span>{t.label}</span>}
              {t.relation && <span>{t.relation}</span>}
              {t.session && <span>session {t.session}</span>}
              {t.declared === "references" && <span>cited in references</span>}
            </div>
            {/* The provider's page for a viewer who may manage the kind; the door line to copy for anyone else. */}
            <Reference address={addressOf(referenceOf(t))} providerUrl={t.ui_url} providerName={provider} />
            {t.backstage && t.backstage.length > 0 && (
              <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, display: "flex", flexDirection: "column", gap: 2 }}>
                {t.backstage.map((b) => (
                  <span key={b}>backstage {b}</span>
                ))}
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
          + Hold a trace or prompt
        </button>
      )}
      {canAdd && open && (
        <form onSubmit={add} style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 7 }}>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Domain
            <select value={domain} onChange={(e) => setDomain(e.target.value as TracingView["domain"])} style={input}>
              <option value="ceremony">ceremony (the research, the screenwalks, the agents)</option>
              <option value="creative">creative (what we create: the stories, the fiction, the creative projects)</option>
              <option value="eng">engineering (the Factory itself)</option>
            </select>
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Resource
            <select value={resource} onChange={(e) => setResource(e.target.value as TracingView["resource"])} style={input}>
              {holds.trace && <option value="trace">trace</option>}
              {holds.prompt && <option value="prompt">prompt</option>}
              {holds.trace && <option value="session">session</option>}
              {holds.trace && <option value="dataset">dataset</option>}
              {holds.trace && <option value="score-config">score config</option>}
            </select>
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            {resource === "prompt" ? "Prompt name" : "Id at the provider"}
            <input required value={id} onChange={(e) => setId(e.target.value)} placeholder={resource === "prompt" ? "miadi-ep120-fork-voice-layer-ingestion-261009" : "94e83f1094c14cc1aeaf3d3b2d94e120"} style={input} />
          </label>
          {resource !== "prompt" && (
            <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
              Name (so the room can show it without a key)
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Miadi Episode 120 | branching, marks, Jev…" style={input} />
            </label>
          )}
          {resource === "prompt" && (
            <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
              Version (optional)
              <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="2" style={input} />
            </label>
          )}
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            What this episode does with it (optional, kebab-case)
            <input value={relation} onChange={(e) => setRelation(e.target.value)} placeholder={resource === "prompt" ? "is-prompted-by · is-assessed-against · generates-with" : "is-traced-in"} style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            The provider's page (kept on the node, shown to people who may edit)
            <input value={uiUrl} onChange={(e) => setUiUrl(e.target.value)} placeholder="https://cloud.langfuse.com/project/…/traces/…" style={input} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy}
              style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
            >
              {busy ? "Holding…" : "Hold it"}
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
