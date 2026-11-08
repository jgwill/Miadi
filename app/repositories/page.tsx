"use client"

/**
 * /repositories — every repository a mapping hub holds or a session record
 * names: how many sessions worked in it, when last, which teams, and its
 * lifecycle and drift once its owner's hub maps it. P4 of the repository
 * mapping (jgwill/medicine-wheel, rispecs/developer-suite/repository-mapping/).
 */

import { useEffect, useMemo, useState } from "react"
import Link from "next/link"
import type { RepositoryListing } from "@miadi/relational-git-repository-mapper"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { Chip, COLUMN_STYLE, PAGE_STYLE, hubText, readApi } from "./shared"

export default function RepositoriesPage() {
  const [listing, setListing] = useState<RepositoryListing | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string }>({})
  const [query, setQuery] = useState("")

  useEffect(() => {
    readApi<RepositoryListing>("/api/repositories").then((r) => {
      if (r.body) setListing(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (listing?.repositories ?? []).filter((r) => !q || `${r.owner}/${r.name} ${r.teams.join(" ")} ${r.lifecycle ?? ""}`.toLowerCase().includes(q))
  }, [listing, query])

  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header>
          <h1 style={{ fontSize: 22, margin: "0 0 4px" }}>Repositories</h1>
          <div style={{ fontSize: 12.5, color: PALETTE.muted }}>The rows each owner&apos;s hub holds, beside the agent sessions that worked in each repository.</div>
        </header>
        {state.denied && <Card title="Repositories">Seeing sessions needs write access to this Miadi.</Card>}
        {state.error && <Card title="Repositories">Could not read /api/repositories: {state.error}</Card>}
        {listing && (
          <>
            <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, color: PALETTE.muted }}>
              <span>{hubText(listing.hub)}</span>
              <span>
                {listing.inventory.records} session records read; {listing.inventory.without_repo} name no repository.
              </span>
            </div>
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search owner/name, team, lifecycle"
              style={{ background: PALETTE.panel, color: PALETTE.text, border: `1px solid ${PALETTE.border}`, borderRadius: 8, padding: "8px 10px", fontSize: 14 }}
            />
            <Card title={`${rows.length} of ${listing.repositories.length} repositories`}>
              <div style={{ display: "flex", flexDirection: "column" }}>
                {rows.map((r) => (
                  <Link
                    key={r.nodeId}
                    href={`/repositories/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.name)}`}
                    style={{ display: "flex", flexWrap: "wrap", alignItems: "baseline", gap: "4px 12px", padding: "9px 0", borderTop: `1px solid ${PALETTE.borderSubtle}`, color: PALETTE.text, textDecoration: "none" }}
                  >
                    <span style={{ fontWeight: 700, minWidth: 220, flex: "1 1 220px", wordBreak: "break-word" }}>
                      {r.owner}/{r.name}
                      {r.host === "host-git" && <span style={{ marginLeft: 6 }}><Chip>host git</Chip></span>}
                      {r.host === "unchecked" && <span style={{ marginLeft: 6 }}><Chip>unchecked</Chip></span>}
                    </span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.textDim, minWidth: 96 }}>{r.sessions} sessions</span>
                    <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.muted, minWidth: 90 }}>{r.last_session?.slice(0, 10) ?? "—"}</span>
                    <span style={{ fontSize: 12, color: r.mapped ? PALETTE.text : PALETTE.muted, minWidth: 150 }}>{r.mapped ? `${r.lifecycle} · ${r.drift}` : "no mapping yet"}</span>
                    <span style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                      {r.teams.map((t) => (
                        <Chip key={t}>{t === "unassigned" ? "no team" : t}</Chip>
                      ))}
                    </span>
                  </Link>
                ))}
                {!rows.length && <div style={{ fontSize: 12.5, color: PALETTE.muted, fontStyle: "italic" }}>No repository matches.</div>}
              </div>
            </Card>
            {listing.missing.length > 0 && (
              <Card title={`Found nowhere (${listing.missing.length})`}>
                <div style={{ fontSize: 12, color: PALETTE.muted, marginBottom: 6 }}>
                  Session records name these, but no such repository is on GitHub or on this host&apos;s git server. The record is what needs correcting.
                </div>
                {listing.missing.map((r) => (
                  <Link key={r.nodeId} href={`/repositories/${encodeURIComponent(r.owner)}/${encodeURIComponent(r.name)}`} style={{ display: "block", padding: "4px 0", fontSize: 13, color: PALETTE.textDim }}>
                    {r.owner}/{r.name} · {r.sessions} sessions
                  </Link>
                ))}
              </Card>
            )}
          </>
        )}
      </div>
    </main>
  )
}
