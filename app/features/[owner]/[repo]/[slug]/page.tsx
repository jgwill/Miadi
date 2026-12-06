"use client"

/**
 * /features/{owner}/{repo}/{slug}: one feature, the page its address opens
 * (`miadi-feature://<owner>/<repo>/<slug>`, jgwill/medicine-wheel#195). A
 * feature is one thing a repository has that serves one platform capability,
 * and an episode is meant to develop one. The page shows the owner hub's row
 * (what it is, its stage, its issues, the episodes it names), the capability
 * it realizes, and the episodes whose manifest names it.
 */

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { ArrowUpRight, BookOpen, Check, CircleSlash, Copy, ListTodo, LoaderCircle, TriangleAlert } from "lucide-react"
import type { FeatureRecord } from "@miadi/relational-git-repository-mapper"
import type { FeatureHolder } from "@/lib/feature-info"
import { PALETTE, FONT_MONO } from "@/app/chronicle/lib/theme"
import { Card } from "@/app/chronicle/components/Card"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { Chip, COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { featureCitation, parseFeatureUri } from "@/app/chronicle/lib/dsl"

type Answer = FeatureRecord & { canonical: string; page: string; holders?: FeatureHolder[]; error?: string; message?: string }

const line = { fontSize: 12.5, color: PALETTE.text, lineHeight: 1.45, margin: "2px 0", overflowWrap: "anywhere" } as const
const mono = { fontFamily: FONT_MONO, fontSize: 12, overflowWrap: "anywhere", color: PALETTE.textDim } as const
/** A line of facts (signature): faint mono, a middle dot between facts from `miadi-facts`. */
const facts = { fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint, lineHeight: 1.5 } as const
const fact = { display: "inline-block", maxWidth: "100%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", verticalAlign: "top" } as const
const action = { width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto", borderRadius: 8 } as const
const short = (repository: string) => repository.replace(/^repository:/, "")
const ISSUE = /^([A-Za-z0-9._-]+)\/([A-Za-z0-9._-]+)#(\d+)$/
const EPISODE = /^miadi-chronicle:(?:\/\/)?0*(\d+)$/

/** An issue as an outbound row: the kind at the left, the reference in gold (it is the link), the arrow in the action column. */
function IssueRow({ issue }: { issue: string }) {
  const m = ISSUE.exec(issue)
  if (!m) return <div style={{ ...mono, color: PALETTE.textDim }}>{issue}</div>
  return (
    <a className={`${ROW_CLASS} miadi-press`} href={`https://github.com/${m[1]}/${m[2]}/issues/${m[3]}`} target="_blank" rel="noreferrer" title={`Open ${issue} on GitHub`} aria-label={`Open the issue ${issue} on GitHub`} style={{ ...ROW, textDecoration: "none" }}>
      <ListTodo size={15} strokeWidth={1.9} aria-hidden color={PALETTE.textDim} style={{ flex: "0 0 auto" }} />
      <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.textDim, flex: "0 0 auto" }}>issue</span>
      <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.accent, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{issue}</span>
      <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>
        <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} />
      </span>
    </a>
  )
}

/** An episode as a row: the kind at the left, the episode in gold (it is the link), how it relates, the arrow at the right. */
function EpisodeRow({ href, label, relation, aria }: { href: string; label: string; relation: string; aria: string }) {
  return (
    <Link className={`${ROW_CLASS} miadi-press`} href={href} title={aria} aria-label={aria} style={{ ...ROW, textDecoration: "none" }}>
      <BookOpen size={15} strokeWidth={1.9} aria-hidden color={PALETTE.textDim} style={{ flex: "0 0 auto" }} />
      <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.textDim, flex: "0 0 auto" }}>episode</span>
      <span style={{ fontSize: 13, color: PALETTE.accent, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</span>
      <span style={{ fontSize: 12.5, color: PALETTE.faint, flex: "0 0 auto", whiteSpace: "nowrap" }}>{relation}</span>
      <span style={action}>
        <ArrowUpRight size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} />
      </span>
    </Link>
  )
}

/** An episode's title from its folder name: `2026-12-06-episode-590-the-review-skills…` reads "The review skills…". */
function episodeTitle(folder?: string): string | undefined {
  const m = folder ? /^\d{4}-\d{2}-\d{2}-episode-\d+-(.+)$/.exec(folder) : null
  if (!m) return undefined
  const words = m[1].replace(/-/g, " ")
  return words.charAt(0).toUpperCase() + words.slice(1)
}

/** A path or address cut at its start so its identifying end shows, the whole in `title`. */
function TailCut({ text, style }: { text: string; style?: React.CSSProperties }) {
  return (
    <div title={text} style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left", ...style }}>
      {"\u200e"}{text}{"\u200e"}
    </div>
  )
}

/** The address with its copy action: the kind word, the address cut at its start so its end shows, the whole in `title`. */
function CiteRow({ address }: { address: string }) {
  const [copied, setCopied] = useState<"idle" | "copied" | "refused">("idle")
  const copy = () => {
    const show = (state: "copied" | "refused") => {
      setCopied(state)
      if (state === "copied") setTimeout(() => setCopied("idle"), 1500)
    }
    // An http front (the tailnet) has no clipboard: say so and show the whole address to select.
    if (!navigator.clipboard) return show("refused")
    navigator.clipboard.writeText(address).then(() => show("copied"), () => show("refused"))
  }
  return (
    <>
    <div className={ROW_CLASS} style={{ ...ROW }}>
      <span style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.textDim, flex: "0 0 auto" }}>feature</span>
      <span title={address} style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.textDim, flex: "1 1 auto", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}>
        {"\u200e"}{address}{"\u200e"}
      </span>
      <button type="button" className="miadi-press" onClick={copy} title={copied === "copied" ? "Copied" : "Copy the address"} aria-label={copied === "copied" ? "Address copied" : "Copy the address"} style={{ ...action, border: "none", background: "transparent", cursor: "pointer" }}>
        {copied === "copied" ? <Check size={16} strokeWidth={1.9} aria-hidden color={PALETTE.textDim} /> : <Copy size={16} strokeWidth={1.9} aria-hidden color={PALETTE.accent} />}
      </button>
    </div>
    {copied === "refused" && (
      <div role="status" style={{ display: "flex", alignItems: "flex-start", gap: 8, marginTop: 6, fontSize: 12.5, color: PALETTE.textDim }}>
        <CircleSlash size={15} strokeWidth={1.9} aria-hidden color={PALETTE.faint} style={{ flex: "0 0 auto", marginTop: 2 }} />
        <span>
          No clipboard here. Select it:{" "}
          <span style={{ fontFamily: FONT_MONO, fontSize: 12, userSelect: "all", overflowWrap: "anywhere" }}>{address}</span>
        </span>
      </div>
    )}
    </>
  )
}

/** A state of the page as a glyph beside its words: working, refused, failed. */
function StateLine({ icon: Icon, color, spin, children }: { icon: typeof LoaderCircle; color: string; spin?: boolean; children: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: PALETTE.textDim }}>
      <Icon size={16} strokeWidth={1.9} aria-hidden color={color} style={{ flex: "0 0 auto" }} className={spin ? "animate-spin motion-reduce:animate-none" : undefined} />
      <span>{children}</span>
    </div>
  )
}

export default function FeaturePage() {
  const params = useParams<{ owner: string; repo: string; slug: string }>()
  const parts = { owner: decodeURIComponent(params.owner), repo: decodeURIComponent(params.repo), slug: decodeURIComponent(params.slug) }
  const parsed = parseFeatureUri(`miadi-feature:${parts.owner}/${parts.repo}/${parts.slug}`)
  const address = parsed ? featureCitation(parsed) : null
  const [answer, setAnswer] = useState<Answer | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string; missing?: string }>({})
  const [holders, setHolders] = useState<FeatureHolder[]>([])
  // Nothing is read for an address that does not parse, so it never loads.
  const [loading, setLoading] = useState(Boolean(parsed))

  const canonical = parsed?.canonical
  useEffect(() => {
    if (!canonical) return
    readApi<Answer>(`/api/repositories/feature?address=${encodeURIComponent(canonical)}`).then((r) => {
      setLoading(false)
      setHolders(r.body?.holders ?? [])
      if (r.status === 404) setState({ missing: r.body?.message ?? "The owner hub holds no such feature." })
      else if (r.body) setAnswer(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [canonical])

  const f = answer?.feature
  const realizes = answer?.realizes
  // The episodes the row names, then those whose manifest names it and the row does not.
  const named = (f?.episodes ?? []).map((e) => Number(EPISODE.exec(e)?.[1])).filter((n) => Number.isFinite(n))
  const fromManifests = holders.filter((h) => h.number === undefined || !named.includes(h.number))
  const episodeCount = named.length + fromManifests.length
  return (
    <main style={PAGE_STYLE}>
      <div style={COLUMN_STYLE}>
        <header style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <Link href={`/repositories/${encodeURIComponent(parts.owner)}/${encodeURIComponent(parts.repo)}`} style={{ fontSize: 12, color: PALETTE.accent, textDecoration: "none" }}>
            {parts.owner}/{parts.repo}
          </Link>
          <h1 style={{ fontSize: 22, margin: 0, wordBreak: "break-word" }}>{f?.name ?? (loading ? "\u00a0" : parts.slug)}</h1>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
            <Chip strong>feature</Chip>
            {f?.stage && <Chip>{f.stage.stage}</Chip>}
            {f && <Chip>{f.status}</Chip>}
            {f && <Chip>{f.revision === "pending" ? "not read by a person yet" : f.revision}</Chip>}
          </div>
        </header>

        {parsed && loading && <Card title="Feature"><StateLine icon={LoaderCircle} color={PALETTE.faint} spin>Reading the owner hub.</StateLine></Card>}
        {!parsed && <Card title="Feature"><StateLine icon={TriangleAlert} color="var(--mw-south-ink, #ff7b72)">This is not a feature address: miadi-feature://&lt;owner&gt;/&lt;repo&gt;/&lt;slug&gt;.</StateLine></Card>}
        {state.denied && <Card title="Feature"><StateLine icon={CircleSlash} color={PALETTE.faint}>Reading the repository mapping needs access to this Miadi.</StateLine></Card>}
        {state.error && <Card title="Feature"><StateLine icon={TriangleAlert} color="var(--mw-south-ink, #ff7b72)">Could not read the repository mapping: {state.error}</StateLine></Card>}
        {state.missing && <Card title="Feature"><StateLine icon={CircleSlash} color={PALETTE.faint}>{state.missing}</StateLine></Card>}

        {address && f && (
          <Card title="Cite it as">
            <CiteRow address={address} />
            <div style={{ ...line, color: PALETTE.faint, marginTop: 6 }}>
              In an episode&apos;s manifest (features:), an issue, a ceremony diary or a circle turn, this address opens this page.
            </div>
          </Card>
        )}

        {f && (
          <Card title="What the hub says">
            <div style={line}>{f.statement ?? "No statement yet: a person writes what it is."}</div>
            <div className="miadi-facts" style={{ ...facts, marginTop: 8 }}>
              <span style={fact}>stated by {f.statedBy}</span>
              <span style={fact}>{f.statedAt.slice(0, 10)}</span>
              {f.stage && f.stage.statedBy !== f.statedBy && <span style={fact}>stage by {f.stage.statedBy}</span>}
            </div>
            <div style={{ ...line, color: PALETTE.faint, marginTop: 8 }}>Read from</div>
            {[...new Set([...f.grounding, ...(f.stage?.grounding ?? [])])].map((g) => (
              <TailCut key={g} text={g} style={facts} />
            ))}
          </Card>
        )}

        {f && (
          <Card title="The capability it realizes">
            {realizes ? (
              <>
                <div style={{ ...line, fontWeight: 700 }}>{realizes.name}</div>
                {realizes.statement && <div style={{ ...line, color: PALETTE.textDim }}>{realizes.statement}</div>}
                <TailCut text={realizes.nodeId} style={{ ...facts, marginTop: 6 }} />
                {realizes.providedBy.length > 0 && <div style={facts}>provided by {realizes.providedBy.map(short).join(", ")}</div>}
              </>
            ) : (
              <div style={{ ...line, color: PALETTE.faint }}>{f.realizes ? `It names ${f.realizes}, which the hub does not hold.` : "It names no capability yet."}</div>
            )}
          </Card>
        )}

        {f && (
          <Card title={`Issues (${f.issues?.length ?? 0})`}>
            {f.issues?.length ? (
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                {f.issues.map((i) => <IssueRow key={i} issue={i} />)}
              </div>
            ) : (
              <div style={{ ...line, color: PALETTE.faint }}>No issue named yet.</div>
            )}
          </Card>
        )}

        {(f || holders.length > 0) && (
          <Card title={`Episodes (${episodeCount})`}>
            {episodeCount === 0 && <div style={{ ...line, color: PALETTE.faint }}>No episode develops or uses it yet.</div>}
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {named.map((n) => {
                const held = holders.find((h) => h.number === n)
                const title = episodeTitle(held?.episode)
                return (
                  <EpisodeRow
                    key={`row-${n}`}
                    href={`/api/chronicle/open?uri=${encodeURIComponent(`miadi-chronicle:${n}`)}`}
                    label={title ? `${n} · ${title}` : String(n)}
                    relation={held ? held.relation : "named in the hub"}
                    aria={held ? `Open Episode ${n}, which ${held.relation} this feature` : `Open Episode ${n}, named by the hub's feature row`}
                  />
                )
              })}
              {fromManifests.map((h) => (
                <EpisodeRow
                  key={h.episode}
                  href={h.number !== undefined ? `/api/chronicle/open?uri=${encodeURIComponent(`miadi-chronicle:${h.number}`)}` : `/chronicle/${encodeURIComponent(h.episode)}`}
                  label={h.number !== undefined ? [h.number, episodeTitle(h.episode)].filter(Boolean).join(" · ") : h.episode}
                  relation={h.relation}
                  aria={`Open ${h.number !== undefined ? `Episode ${h.number}` : h.episode}, which ${h.relation} this feature`}
                />
              ))}
            </div>
          </Card>
        )}
      </div>
    </main>
  )
}
