"use client"

/**
 * The capabilities an episode holds: what it used, revised or brought into
 * being, at which version, with the evidence of the work, each opening its
 * registry page through `miadi-capability:<owner>/<repo>/<kind>/<name>`, and
 * the form that holds one, and for a manager a way to stop holding one
 * (Episode 568's Capability Registry, EpisodeCapabilityHolding; P19).
 */

import { useCallback, useEffect, useState } from "react"
import { PALETTE, FONT_MONO } from "../lib/theme"

interface CapabilityView {
  capability: string
  relation: "uses" | "revises" | "brings-into-being"
  version?: string
  evidence?: string[]
  title?: string
  added?: string
}

interface RelatedView {
  relation: "consumes" | "consumed-by" | "ships" | "shipped-by"
  name: string
  address: string
}

const RELATIONS = ["uses", "revises", "brings-into-being"] as const
const RELATED_WORDS: Record<RelatedView["relation"], string> = { consumes: "consumes", "consumed-by": "consumed by", ships: "ships", "shipped-by": "shipped by" }
/** How many capabilities beside this one a row shows; its page shows them all. */
const RELATED_SHOWN = 6
const api = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/capabilities`
const openDoor = (address: string) => `/api/chronicle/open?uri=${encodeURIComponent(address)}`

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

/** `owner/repo · kind name` from `miadi-capability:owner/repo/kind/name`. */
function partsOf(address: string): { where: string; kind: string; name: string } {
  const m = /^miadi-capability:(?:\/\/)?([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/.exec(address)
  return m ? { where: `${m[1]}/${m[2]}`, kind: m[3]!, name: m[4]! } : { where: "", kind: "capability", name: address }
}

/** Where a piece of evidence can be read: a GitHub issue or pull request, a commit, an npm release. */
function evidenceUrl(e: string): string | null {
  const pr = /^([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+)#(\d+)$/.exec(e)
  if (pr && !(pr[1] === "jgwill" && pr[2] === "episodes")) return `https://github.com/${pr[1]}/${pr[2]}/issues/${pr[3]}`
  const commit = /^([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+)@([0-9a-f]{7,40})$/.exec(e)
  if (commit && !(commit[1] === "jgwill" && commit[2] === "episodes")) return `https://github.com/${commit[1]}/${commit[2]}/commit/${commit[3]}`
  const npm = /^npm:(@?[^@\s]+)@([0-9A-Za-z.+-]+)$/.exec(e)
  if (npm) return `https://www.npmjs.com/package/${npm[1]}/v/${npm[2]}`
  return null
}

export function EpisodeCapabilities({ episode }: { episode: string }) {
  const [held, setHeld] = useState<CapabilityView[] | null>(null)
  const [related, setRelated] = useState<Record<string, RelatedView[]>>({})
  const [error, setError] = useState<string | null>(null)
  const [canAdd, setCanAdd] = useState(false)
  const [open, setOpen] = useState(false)
  const [address, setAddress] = useState("")
  const [relation, setRelation] = useState<(typeof RELATIONS)[number]>("uses")
  const [version, setVersion] = useState("")
  const [evidence, setEvidence] = useState("")
  const [busy, setBusy] = useState(false)
  const [outcome, setOutcome] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    try {
      const r = await fetch(api(episode), { credentials: "include", cache: "no-store" })
      const body = (await r.json().catch(() => ({}))) as { capabilities?: CapabilityView[]; related?: Record<string, RelatedView[]>; message?: string; error?: string }
      if (!r.ok) return setError(body.message ?? body.error ?? `HTTP ${r.status}`)
      setHeld(body.capabilities ?? [])
      setRelated(body.related ?? {})
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    }
  }, [episode])

  useEffect(() => {
    void load()
    fetch("/api/chronicle/episodes", { credentials: "include", cache: "no-store" })
      .then((r) => r.json())
      .then((body: { capabilities?: { hold?: { capability?: boolean } } }) => setCanAdd(body.capabilities?.hold?.capability === true))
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
          capability: address.trim(),
          relation,
          ...(version.trim() ? { version: version.trim() } : {}),
          ...(evidence.trim() ? { evidence: evidence.trim().split(/[\s,]+/).filter(Boolean) } : {}),
        }),
      })
      const body = (await r.json().catch(() => ({}))) as { entry?: CapabilityView; wheel?: { edge?: { state: string } }; relationNote?: string; message?: string; error?: string }
      if (!r.ok) {
        setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      } else {
        const name = body.entry ? partsOf(body.entry.capability).name : "The capability"
        const onWheel = body.wheel?.edge?.state === "pending" ? " The wheel edge is pending." : ""
        setOutcome({ ok: true, text: `${name} is held by the episode.${onWheel}${body.relationNote ? ` ${body.relationNote}.` : ""}` })
        setAddress("")
        setVersion("")
        setEvidence("")
        await load()
      }
    } catch (e) {
      setOutcome({ ok: false, text: e instanceof Error ? e.message : String(e) })
    } finally {
      setBusy(false)
    }
  }

  async function remove(c: CapabilityView) {
    setBusy(true)
    setOutcome(null)
    try {
      const r = await fetch(api(episode), {
        method: "DELETE",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ capability: c.capability, ...(c.version ? { version: c.version } : {}) }),
      })
      const body = (await r.json().catch(() => ({}))) as { wheel?: { state?: string }; message?: string; error?: string }
      if (!r.ok) setOutcome({ ok: false, text: body.message ?? body.error ?? `HTTP ${r.status}` })
      else {
        const edge = body.wheel?.state === "deleted" ? " Its wheel edge is removed." : body.wheel?.state === "pending" ? " The wheel edge is pending." : ""
        setOutcome({ ok: true, text: `${partsOf(c.capability).name}${c.version ? ` ${c.version}` : ""} is no longer held.${edge}` })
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
      {error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>capabilities: {error}</div>}
      {held === null && !error && <div style={{ fontSize: 12.5, color: PALETTE.muted }}>Reading the capabilities…</div>}
      {held?.length === 0 && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No capability held by this episode yet.</div>}
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {held?.map((c, index) => {
          const p = partsOf(c.capability)
          // Two versions of one capability show what is beside it once.
          const beside = held.findIndex((h) => h.capability === c.capability) === index ? (related[c.capability] ?? []) : []
          return (
            <div key={`${c.capability}@${c.version ?? ""}`} style={{ display: "flex", flexDirection: "column", gap: 4 }} data-capability={c.capability}>
              <div style={{ fontSize: 13, lineHeight: 1.3 }}>
                <span style={{ color: PALETTE.textDim }}>{c.relation.replace(/-/g, " ")} </span>
                <a href={openDoor(c.capability)} style={{ fontWeight: 700, color: PALETTE.accent }}>
                  ⬡ {c.title ?? p.name}
                </a>
                {c.version && <span style={{ color: PALETTE.textDim }}> {c.version}</span>}
                {canAdd && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void remove(c)}
                    title="Stop holding it at this version"
                    style={{ marginLeft: 8, padding: "1px 7px", borderRadius: 6, fontSize: 10.5, background: "transparent", color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: busy ? "wait" : "pointer" }}
                  >
                    remove
                  </button>
                )}
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 8, fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.muted }}>
                <span>{p.kind}</span>
                <span>{p.where}</span>
                {c.evidence?.map((e) => {
                  const url = evidenceUrl(e)
                  return url ? (
                    <a key={e} href={url} target="_blank" rel="noreferrer" style={{ color: PALETTE.muted }}>
                      {e}
                    </a>
                  ) : (
                    <span key={e}>{e}</span>
                  )
                })}
              </div>
              {(["consumes", "consumed-by", "ships", "shipped-by"] as const).map((relation) => {
                const links = beside.filter((b) => b.relation === relation)
                if (links.length === 0) return null
                return (
                  <div key={relation} style={{ fontSize: 11.5, color: PALETTE.muted, lineHeight: 1.45 }}>
                    {RELATED_WORDS[relation]}{" "}
                    {links.slice(0, RELATED_SHOWN).map((b, i) => (
                      <span key={b.address}>
                        {i > 0 && ", "}
                        <a href={openDoor(b.address)} style={{ color: PALETTE.textDim }}>
                          {b.name}
                        </a>
                      </span>
                    ))}
                    {links.length > RELATED_SHOWN && (
                      <a href={openDoor(c.capability)} style={{ color: PALETTE.muted }}>
                        {` and ${links.length - RELATED_SHOWN} more`}
                      </a>
                    )}
                  </div>
                )
              })}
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
          + Hold a capability
        </button>
      )}
      {canAdd && open && (
        <form onSubmit={add} style={{ marginTop: 12, display: "flex", flexDirection: "column", gap: 7 }}>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Address
            <input required value={address} onChange={(e) => setAddress(e.target.value)} placeholder="miadi-capability://<owner>/<repo>/<kind>/<name>" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            What this episode did with it
            <select value={relation} onChange={(e) => setRelation(e.target.value as (typeof RELATIONS)[number])} style={input}>
              {RELATIONS.map((r) => (
                <option key={r} value={r}>
                  {r.replace(/-/g, " ")}
                </option>
              ))}
            </select>
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Version (the one used, or released)
            <input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="0.5.1" style={input} />
          </label>
          <label style={{ fontSize: 11.5, color: PALETTE.muted }}>
            Evidence (space or comma separated)
            <input value={evidence} onChange={(e) => setEvidence(e.target.value)} placeholder="owner/repo#n owner/repo@<sha> session:<uuid> npm:<package>@<version>" style={input} />
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="submit"
              disabled={busy}
              style={{ padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 800, cursor: busy ? "wait" : "pointer", background: PALETTE.accent, color: PALETTE.bg, border: "none", fontFamily: "inherit" }}
            >
              {busy ? "Holding…" : "Hold the capability"}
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
