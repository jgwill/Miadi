"use client"

/**
 * /repositories/{owner}/{name} — one repository: what its owner's hub says it
 * is (lifecycle, purpose, git drift, features, relations), or "no mapping
 * yet", and every session the inventory says worked in it, with its team, its
 * ending and what it started from.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import type { HubState, InventoryState, RepositoryView } from "@miadi/relational-git-repository-mapper"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { Chip, COLUMN_STYLE, PAGE_STYLE, hubText, readApi } from "../../shared"

type Detail = { hub: HubState; inventory: InventoryState; repository?: RepositoryView; message?: string }

const line = { fontSize: 12.5, color: PALETTE.text, lineHeight: 1.45, margin: "2px 0" } as const
const meta = { display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" } as const

export default function RepositoryPage() {
  const params = useParams<{ owner: string; name: string }>()
  const owner = decodeURIComponent(params.owner)
  const name = decodeURIComponent(params.name)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string }>({})

  useEffect(() => {
    readApi<Detail>(`/api/repositories/${encodeURIComponent(owner)}/${encodeURIComponent(name)}`).then((r) => {
      if (r.body) setDetail(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [owner, name])

  const r = detail?.repository
  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Link href="/repositories" style={{ fontSize: 12, color: PALETTE.accent, textDecoration: "none" }}>
            ← Repositories
          </Link>
          <h1 style={{ fontSize: 22, margin: 0, wordBreak: "break-word" }}>
            {r ? `${r.owner}/${r.name}` : `${owner}/${name}`}
          </h1>
          {r?.url && (
            <a href={r.url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: PALETTE.accent }}>
              {r.url}
            </a>
          )}
          {r && !r.url && (
            <div style={{ fontSize: 12, color: PALETTE.muted }}>
              {r.where.host === "host-git"
                ? `On this host's git server, not on GitHub: ${r.where.url ?? ""}`
                : r.where.host === "missing"
                  ? "Named by session records, but no such repository was found on GitHub or on this host's git server."
                  : "Not checked yet: miadi-repomap where finds where it lives."}
            </div>
          )}
        </header>
        {state.denied && <Card title="Repository">Seeing sessions needs write access to this Miadi.</Card>}
        {state.error && <Card title="Repository">Could not read the repository: {state.error}</Card>}
        {detail && !r && <Card title="Repository">{detail.message ?? "In no hub and no session record."}</Card>}
        {r && (
          <>
            <Card title="Mapping">
              {r.repository ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <div style={meta}>
                    <Chip strong>{r.repository.lifecycle}</Chip>
                    <Chip>{r.repository.origin}</Chip>
                    <Chip>purpose {r.repository.status}</Chip>
                    <Chip>{r.repository.revision}</Chip>
                    {r.source && <Chip>from {r.source}</Chip>}
                  </div>
                  {r.repository.purpose && <p style={line}>{r.repository.purpose}</p>}
                  {r.repository.horizon && <p style={{ ...line, color: PALETTE.textDim }}>Horizon: {r.repository.horizon}</p>}
                  {r.reading && <p style={{ ...line, color: r.reading.drift === "drifted" ? PALETTE.accent : PALETTE.muted }}>Git: {r.reading.reason} ({r.reading.drift})</p>}
                  {r.repository.fields.length > 0 && (
                    <div style={meta}>
                      {r.repository.fields.map((f) => (
                        <Chip key={f}>{f.replace(/^research-field:/, "")}</Chip>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ fontSize: 12.5, color: PALETTE.muted }}>{detail ? hubText(detail.hub) : null}</div>
              )}
            </Card>
            {r.features.length > 0 && (
              <Card title={`Features (${r.features.length})`}>
                {r.features.map((f) => (
                  <div key={f.nodeId} style={{ padding: "6px 0", borderTop: `1px solid ${PALETTE.borderSubtle}` }}>
                    <div style={meta}>
                      <b style={{ fontSize: 13 }}>{f.name}</b>
                      <Chip>{f.status}</Chip>
                      {f.realizes && <Chip>realizes {f.realizes.replace(/^capability:/, "")}</Chip>}
                    </div>
                    {f.statement && <p style={line}>{f.statement}</p>}
                    <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint }}>{f.nodeId}</div>
                  </div>
                ))}
              </Card>
            )}
            {r.relations.length > 0 && (
              <Card title={`Relations (${r.relations.length})`}>
                {r.relations.map((x) => (
                  <div key={`${x.from} ${x.type} ${x.to}`} style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.textDim, padding: "3px 0", wordBreak: "break-word" }}>
                    {x.from} <span style={{ color: PALETTE.accent }}>{x.type}</span> {x.to}
                  </div>
                ))}
              </Card>
            )}
            {(r.lineage.learned_from.length > 0 || r.lineage.taught.length > 0 || r.capabilities.length > 0) && (
              <Card title="Lineage">
                <div style={{ fontSize: 12, color: PALETTE.muted, marginBottom: 6 }}>Which repository learned from which, and what it provides. A lineage is not a dependency.</div>
                {(
                  [
                    ["Learned from", r.lineage.learned_from],
                    ["Taught", r.lineage.taught],
                  ] as const
                ).map(([label, links]) =>
                  links.length ? (
                    <div key={label} style={{ padding: "4px 0" }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: PALETTE.textDim }}>{label}</div>
                      {links.map((l) => {
                        const [lo, ln] = l.repository.replace(/^repository:/, "").split("/")
                        return (
                          <div key={l.repository} style={{ padding: "5px 0", borderTop: `1px solid ${PALETTE.borderSubtle}` }}>
                            <Link href={`/repositories/${encodeURIComponent(lo)}/${encodeURIComponent(ln)}`} style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, textDecoration: "none" }}>
                              {lo}/{ln}
                            </Link>{" "}
                            <Chip>{l.revision}</Chip>
                            {l.description && <p style={line}>{l.description}</p>}
                          </div>
                        )
                      })}
                    </div>
                  ) : null,
                )}
                {r.capabilities.length > 0 && (
                  <div style={{ padding: "4px 0" }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: PALETTE.textDim }}>Provides ({r.capabilities.length})</div>
                    {(["package", "cli", "skill"] as const).map((kind) => {
                      const of = r.capabilities.filter((c) => c.kind === kind)
                      if (!of.length) return null
                      return (
                        <div key={kind} style={{ padding: "5px 0", borderTop: `1px solid ${PALETTE.borderSubtle}` }}>
                          <div style={{ fontSize: 11.5, color: PALETTE.muted, marginBottom: 4 }}>
                            {kind === "package" ? "Packages" : kind === "cli" ? "CLIs" : "Skills"} ({of.length})
                          </div>
                          <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                            {of.map((c) => (
                              <span key={c.nodeId} title={c.statement ?? `${c.status}: no statement within 55 words`}>
                                <Chip strong={c.status === "clear"}>{c.name}</Chip>
                              </span>
                            ))}
                          </div>
                        </div>
                      )
                    })}
                    <div style={{ fontSize: 11, color: PALETTE.faint, marginTop: 4 }}>Read from the default branch by miadi-repomap scan; pending until read by a person.</div>
                  </div>
                )}
              </Card>
            )}
            {r.episodes.length > 0 && (
              <Card title={`Episodes (${r.episodes.length})`}>
                <div style={{ fontSize: 12, color: PALETTE.muted, marginBottom: 6 }}>The episodes its sessions worked in, as their inventory records say.</div>
                {r.episodes.map((e) => (
                  <div key={e.folder ?? e.number} style={{ padding: "5px 0", borderTop: `1px solid ${PALETTE.borderSubtle}`, display: "flex", flexWrap: "wrap", gap: 8, alignItems: "baseline" }}>
                    {e.folder ? (
                      <Link href={`/chronicle/${encodeURIComponent(e.folder)}`} style={{ fontSize: 13, fontWeight: 700, color: PALETTE.accent, textDecoration: "none" }}>
                        {e.number !== undefined ? `Episode ${e.number}` : e.folder}
                      </Link>
                    ) : (
                      <b style={{ fontSize: 13 }}>Episode {e.number}</b>
                    )}
                    {e.number !== undefined && <Chip>miadi-chronicle://{e.number}</Chip>}
                    {e.title && <span style={{ fontSize: 12.5, color: PALETTE.textDim }}>{e.title}</span>}
                    <span style={{ fontFamily: FONT_MONO, fontSize: 11, color: PALETTE.muted }}>{e.sessions} sessions</span>
                  </div>
                ))}
              </Card>
            )}
            <Card title={`Sessions (${r.sessions.length})`}>
              {!r.sessions.length && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No session record names this repository.</div>}
              {r.sessions.map((s) => (
                <div key={s.session_id} data-session={s.session_id} style={{ display: "flex", flexDirection: "column", gap: 3, padding: "8px 0", borderTop: `1px solid ${PALETTE.borderSubtle}` }}>
                  <div style={{ fontSize: 13, fontWeight: 700, wordBreak: "break-word" }}>{s.tmux_session_name ?? s.session_id.slice(0, 8)}</div>
                  <div style={meta}>
                    <Chip>miadi-session:{s.session_id.slice(0, 8)}</Chip>
                    {s.team && <Chip strong>{s.team === "unassigned" ? "no team" : s.team}</Chip>}
                    {s.status && <Chip>{s.status}</Chip>}
                    {s.date && <Chip>{s.date.slice(0, 10)}</Chip>}
                    {s.disposition && <Chip strong>ending {s.disposition.decided ?? `${s.disposition.proposed} proposed`}</Chip>}
                  </div>
                  {s.mission && <p style={line}>{s.mission}</p>}
                  {s.work_completed.length > 0 && (
                    <div style={{ fontSize: 12, color: PALETTE.textDim }}>
                      Completed: {s.work_completed.slice(0, 3).join(" · ")}
                      {s.work_completed.length > 3 ? ` · and ${s.work_completed.length - 3} more` : ""}
                    </div>
                  )}
                  {s.evidence && <div style={{ fontFamily: FONT_MONO, fontSize: 10.5, color: PALETTE.faint, wordBreak: "break-all" }}>started from {s.evidence.join(", ")}</div>}
                </div>
              ))}
            </Card>
          </>
        )}
      </div>
    </main>
  )
}
