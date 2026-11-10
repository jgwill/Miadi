"use client"

/**
 * /capabilities/{owner}/{repo}/{kind}/{name} — one capability, the page its
 * address opens (`miadi-capability://<owner>/<repo>/<kind>/<name>`, Episode
 * 568's Capability Registry): what its files say it is, where and at which
 * commit they were read, its review state, the address to cite it by, and
 * for a package what it consumes and what consumes it, and the episodes that
 * used, revised or brought it into being (Episode 568, EpisodeCapabilityHolding).
 * To the write tier, also the sessions whose inventory record names it
 * (jgwill/Miadi#993).
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { CircleCheck, CircleEllipsis, CircleHelp, CirclePause, type LucideIcon } from "lucide-react"
import type { CapabilityRecord, CapabilitySession, ImpactLink } from "@miadi/relational-git-repository-mapper"
import { OpenInTide } from "@/components/tide/open-in-tide"
import type { CapabilityHolder } from "@/lib/capability-info"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { Chip, COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { capabilityCitation, capabilityPageRoute, parseCapabilityUri } from "@/app/chronicle/lib/dsl"

type Answer = CapabilityRecord & { canonical: string; page: string; episodes?: CapabilityHolder[]; error?: string; message?: string }

const line = { fontSize: 12.5, color: PALETTE.text, lineHeight: 1.45, margin: "2px 0" } as const
const mono = { fontFamily: FONT_MONO, fontSize: 12, wordBreak: "break-all" } as const
const short = (repository: string) => repository.replace(/^repository:/, "")

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const SEAT = { text: PALETTE.text, textDim: PALETTE.textDim, faint: PALETTE.faint, accent: PALETTE.accent, border: PALETTE.borderMid, card: PALETTE.cardAlt }
/** A fact is one token: the line breaks between facts, and inside one only when it is wider than the line. */
const facts = { fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint, lineHeight: 1.5 } as const
const fact = { display: "inline-block", maxWidth: "100%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", verticalAlign: "top" } as const
/**
 * The record's work status as a glyph (signature: completed CircleCheck dim, held CirclePause
 * gold). Never a dashed circle: the seat row's dashed ring beside it already means "runs or
 * not, unknown" on this card, so in progress is CircleEllipsis, whose outline is solid.
 */
const WORK: Record<string, { icon: LucideIcon; color: string }> = {
  complete: { icon: CircleCheck, color: PALETTE.textDim },
  held: { icon: CirclePause, color: PALETTE.accent },
  in_progress: { icon: CircleEllipsis, color: PALETTE.faint },
}
const relationOf = (relation?: string) => (relation ?? "names").replace(/-/g, " ")
/** The relations the record names, in its order: "revises", "revises · uses". The versions are on the entry lines. */
const howOf = (s: CapabilitySession) => [...new Set(s.entries.map((e) => relationOf(e.relation)))].join(" · ")

function SessionEntry({ s }: { s: CapabilitySession }) {
  const work = WORK[s.status ?? ""] ?? { icon: CircleHelp, color: PALETTE.faint }
  const Work = work.icon
  const relations = new Set(s.entries.map((e) => relationOf(e.relation)))
  return (
    <div data-session={s.session_id} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
      {UUID.test(s.session_id) ? (
        <OpenInTide session={s.session_id} how={howOf(s)} tmux={s.tmux_session_name} palette={SEAT} />
      ) : (
        <div style={line}>{s.tmux_session_name ?? s.session_id} <span style={{ color: PALETTE.textDim }}>{howOf(s)}</span></div>
      )}
      <div className="miadi-facts" style={{ ...facts, paddingLeft: 10 }}>
        <span style={{ ...fact, display: "inline-flex", alignItems: "center", gap: 4, verticalAlign: "top" }}>
          <Work size={13} strokeWidth={1.9} color={work.color} aria-hidden style={{ flex: "0 0 auto" }} />
          {s.status ? s.status.replace(/_/g, " ") : "no status"}
        </span>
        {s.date && <span style={fact}>{s.date}</span>}
      </div>
      {s.entries.map((e, i) => (
        <div key={i} className="miadi-facts" style={{ ...facts, paddingLeft: 10 }}>
          <span style={{ ...fact, color: PALETTE.textDim }}>{[relations.size > 1 || !e.version ? relationOf(e.relation) : "", e.version ?? ""].filter(Boolean).join(" ")}</span>
          {e.evidence?.map((ref) => <span key={ref} style={fact} title={ref}>{ref}</span>)}
        </div>
      ))}
    </div>
  )
}

function PackageLink({ link }: { link: ImpactLink }) {
  const [owner, repo] = short(link.repository).split("/")
  const route = owner && repo ? capabilityPageRoute({ owner, repo, kind: "package", name: link.name }) : null
  return (
    <div style={line}>
      {route ? <Link href={route} style={{ color: PALETTE.accent, textDecoration: "none" }}>{link.name}</Link> : link.name}
      <span style={{ color: PALETTE.muted }}>{link.version ? ` ${link.version}` : ""} · {link.range}</span>
    </div>
  )
}

export default function CapabilityPage() {
  const params = useParams<{ owner: string; repo: string; kind: string; name: string[] }>()
  const parts = {
    owner: decodeURIComponent(params.owner),
    repo: decodeURIComponent(params.repo),
    kind: decodeURIComponent(params.kind),
    name: (params.name ?? []).map((s) => decodeURIComponent(s)).join("/"),
  }
  const parsed = parseCapabilityUri(`miadi-capability:${parts.owner}/${parts.repo}/${parts.kind}/${parts.name}`)
  const address = parsed ? capabilityCitation(parsed) : null
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string; missing?: string }>({})
  const [episodes, setEpisodes] = useState<CapabilityHolder[]>([])

  const canonical = parsed?.canonical
  useEffect(() => {
    if (!canonical) return
    readApi<Answer>(`/api/repositories/capability?address=${encodeURIComponent(canonical)}`).then((r) => {
      setEpisodes(r.body?.episodes ?? [])
      if (r.status === 404) setState({ missing: r.body?.message ?? "The registry holds no such capability." })
      else if (r.body) setAnswer(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [canonical])

  const c = answer?.capability
  const impact = answer?.impact
  const direct = impact?.consumers.filter((x) => x.depth === 1) ?? []
  const further = impact?.consumers.filter((x) => x.depth > 1) ?? []
  const commands = answer?.related.filter((r) => r.relation === "ships" || r.relation === "shipped-by") ?? []
  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Link href={`/repositories/${encodeURIComponent(parts.owner)}/${encodeURIComponent(parts.repo)}`} style={{ fontSize: 12, color: PALETTE.accent, textDecoration: "none" }}>
            ← {parts.owner}/{parts.repo}
          </Link>
          <h1 style={{ fontSize: 22, margin: 0, wordBreak: "break-word" }}>{parts.name || "Capability"}</h1>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            <Chip strong>{parts.kind}</Chip>
            {c && <Chip>{c.status}</Chip>}
            {c && <Chip>{c.revision === "pending" ? "not read by a person yet" : c.revision}</Chip>}
            {impact?.package.version && <Chip>{impact.package.version}</Chip>}
          </div>
        </header>

        {!parsed && <Card title="Capability">This is not a capability address: miadi-capability://&lt;owner&gt;/&lt;repo&gt;/&lt;kind&gt;/&lt;name&gt;.</Card>}
        {state.denied && <Card title="Capability">Reading the capability registry needs access to this Miadi.</Card>}
        {state.error && <Card title="Capability">Could not read the registry: {state.error}</Card>}
        {state.missing && <Card title="Capability">{state.missing}</Card>}

        {address && (
          <Card title="Cite it as">
            <div style={mono}>{address}</div>
            <div style={{ ...line, color: PALETTE.muted, marginTop: 6 }}>
              In an episode, an issue, an inquiry, a ceremony diary or a circle turn, this address opens this page.
            </div>
          </Card>
        )}

        {c && (
          <Card title="What its files say">
            <div style={line}>{c.statement ?? "No statement: its files say nothing about it within 55 words, so it needs resolution by a person."}</div>
            <div style={{ ...line, color: PALETTE.muted, marginTop: 8 }}>Read from</div>
            {c.grounding.map((g) => (
              <div key={g} style={mono}>{g}</div>
            ))}
            <div style={{ ...line, color: PALETTE.muted, marginTop: 8 }}>
              Stated by {c.statedBy}, {c.statedAt.slice(0, 10)}. Provided by {c.providedBy.map(short).join(", ")}.
            </div>
          </Card>
        )}

        {(c || episodes.length > 0) && (
          <Card title={`Episodes (${episodes.length})`}>
            {episodes.length === 0 ? (
              <div style={{ ...line, color: PALETTE.muted }}>No episode records using, revising or bringing it into being yet.</div>
            ) : (
              episodes.map((h) => (
                <div key={`${h.episode}@${h.version ?? ""}`} style={{ margin: "4px 0" }}>
                  <div style={line}>
                    <Link href={`/chronicle/${encodeURIComponent(h.episode)}`} style={{ color: PALETTE.accent, textDecoration: "none" }}>
                      {h.number !== undefined ? `Episode ${h.number}` : h.episode}
                    </Link>
                    <span style={{ color: PALETTE.textDim }}> {h.relation.replace(/-/g, " ")}{h.version ? ` ${h.version}` : ""}</span>
                    {h.number !== undefined && <span style={{ ...mono, color: PALETTE.muted }}> miadi-chronicle://{h.number}</span>}
                  </div>
                  {h.evidence && h.evidence.length > 0 && <div style={{ ...mono, color: PALETTE.muted }}>{h.evidence.join(" · ")}</div>}
                </div>
              ))
            )}
          </Card>
        )}

        {answer?.sessions && (
          <Card title={`Sessions (${answer.sessions.length})`}>
            {answer.sessions.length === 0 ? (
              <div style={{ ...line, color: PALETTE.faint }}>No session record names it yet.</div>
            ) : (
              answer.sessions.map((s, i) => (
                <div key={s.session_id} style={{ padding: "8px 0", borderTop: i ? `1px solid ${PALETTE.borderSubtle}` : "none" }}>
                  <SessionEntry s={s} />
                </div>
              ))
            )}
          </Card>
        )}

        {commands.length > 0 && (
          <Card title={c?.kind === "cli" ? "Shipped by" : "Commands it ships"}>
            {commands.map((r) => {
              const p = parseCapabilityUri(r.address)
              return (
                <div key={r.address} style={line}>
                  {p ? <Link href={capabilityPageRoute(p)} style={{ color: PALETTE.accent, textDecoration: "none" }}>{r.name}</Link> : r.name}
                  <span style={{ ...mono, color: PALETTE.muted }}> {r.address}</span>
                </div>
              )
            })}
          </Card>
        )}

        {impact && (
          <Card title="What it consumes, and what consumes it">
            <div style={{ fontSize: 12, fontWeight: 700, color: PALETTE.textDim }}>Consumes ({impact.consumes.length})</div>
            {impact.consumes.length === 0 ? <div style={{ ...line, color: PALETTE.muted }}>No first-party package.</div> : impact.consumes.map((l) => <PackageLink key={l.name} link={l} />)}
            <div style={{ fontSize: 12, fontWeight: 700, color: PALETTE.textDim, marginTop: 10 }}>Consumed by ({direct.length} directly{further.length ? `, ${further.length} through them` : ""})</div>
            {direct.length === 0 ? <div style={{ ...line, color: PALETTE.muted }}>No first-party package the registry read.</div> : direct.map((l) => <PackageLink key={l.name} link={l} />)}
            <div style={{ ...line, color: PALETTE.muted, marginTop: 8 }}>
              What a bump asks of each: <span style={mono}>miadi-repomap impact {impact.package.name} --bump patch|minor|major</span>
            </div>
          </Card>
        )}
      </div>
    </main>
  )
}
