"use client"

/**
 * /inquiries — every inquiry the signed-in person may read, from both stores: connector records
 * (`inquiry:<uuid>`, opened through open_inquiry) and shelf folders (`inquiry-artefact:<folder>`).
 * One search reads ids, titles, questions, folder names and what each cites, so a pasted id finds
 * its inquiry; Enter opens it when one matches. Each row opens /inquiries/<id>.
 * The look is skills/miadi-ui-signature. jgwill/Miadi#876.
 */

import { useEffect, useMemo, useRef, useState } from "react"
import type React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronRight, FolderOpen, Layers, MessageCircleQuestion, Search, TriangleAlert, X, type LucideIcon } from "lucide-react"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { FONT_MONO, PALETTE } from "@/app/chronicle/lib/theme"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { FAILED, IconAction, STANDING, WordAction, dayOnly, entryKind, glyph, inquiryHref, plural, short, spinner, type InquiryEntry } from "./parts"

interface Listing {
  person: { id: string; name: string }
  inquiries: InquiryEntry[]
  notes: string[]
}

type Source = "all" | "record" | "folder"
const SOURCES: Array<{ id: Source; label: string; icon: LucideIcon }> = [
  { id: "all", label: "All", icon: Layers },
  { id: "record", label: "Asked", icon: MessageCircleQuestion },
  { id: "folder", label: "Folders", icon: FolderOpen },
]

/** A pasted address or prefixed id reads as the id it ends in. */
const normal = (q: string) => q.trim().toLowerCase().replace(/^.*\/inquir(?:y|ies)\//, "").replace(/^inquiry(?:-artefact)?(?::|%3a)/, "")

const haystack = (e: InquiryEntry) => [e.id, e.ref, e.artefact, e.title, e.text, e.by, e.circle, e.issue, ...e.refs, ...e.related].filter(Boolean).join("\n").toLowerCase()

function relatedWords(e: InquiryEntry): string | null {
  if (!e.related.length) return null
  const n = e.related.length
  return e.source === "record" ? `answered by ${plural(n, "folder")}` : `answers ${n} ${n === 1 ? "inquiry" : "inquiries"}`
}

function InquiryRow({ e }: { e: InquiryEntry }) {
  const kind = entryKind(e)
  const state = STANDING[e.standing]
  const related = relatedWords(e)
  return (
    <li style={{ listStyle: "none", minWidth: 0 }}>
      <Link href={inquiryHref(e.id)} className={`${ROW_CLASS} miadi-press`} title={`${e.ref}: open its page`} aria-label={`${kind.label} ${short(e.id)}, ${e.title}, ${e.status}: open its page`} style={{ ...ROW, color: PALETTE.text, textDecoration: "none" }}>
        <span title={`${state.label}: ${e.status}`} style={{ display: "inline-flex", flex: "0 0 auto" }}>{glyph(state.icon, state.color)}</span>
        <span style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minWidth: 0, padding: "4px 0" }}>
          <span style={{ fontSize: 14, color: PALETTE.accent, overflow: "hidden", textOverflow: "ellipsis", display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflowWrap: "anywhere" }}>{e.title}</span>
          <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>
            <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>{glyph(kind.icon, PALETTE.faint, 13)}{kind.label.toLowerCase()}</span>
            <span style={{ color: PALETTE.textDim }} title={e.id}>{short(e.id)}</span>
            {e.by && <span>{e.by}</span>}
            {e.circle && <span>{e.circle}</span>}
            {related && <span>{related}</span>}
            {e.at && <span>{dayOnly(e.at)}</span>}
          </span>
        </span>
        <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>{glyph(ChevronRight, PALETTE.accent)}</span>
      </Link>
    </li>
  )
}

export default function InquiriesPage() {
  const router = useRouter()
  const [listing, setListing] = useState<Listing | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string }>({})
  const [query, setQuery] = useState("")
  const [source, setSource] = useState<Source>("all")
  const field = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    // `?q=` fills the search, so a link can land on an id already looked for.
    const q = new URLSearchParams(window.location.search).get("q")
    if (q) setQuery(q)
    readApi<Listing>("/api/inquiries").then((r) => {
      if (r.body && !r.denied) setListing(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [])

  const all = useMemo(() => listing?.inquiries ?? [], [listing])
  const indexed = useMemo(() => all.map((e) => ({ e, text: haystack(e) })), [all])
  const words = normal(query).split(/\s+/).filter(Boolean)
  const matching = indexed.filter(({ text }) => words.every((w) => text.includes(w))).map(({ e }) => e)
  const shown = matching.filter((e) => source === "all" || e.source === source)
  const countOf = (s: Source) => matching.filter((e) => s === "all" || e.source === s).length
  const records = all.filter((e) => e.source === "record").length

  const open = (e: React.FormEvent) => {
    e.preventDefault()
    if (shown.length === 1) router.push(inquiryHref(shown[0]!.id))
  }

  return (
    <main style={PAGE_STYLE}>
      <div style={{ ...COLUMN_STYLE, maxWidth: 920, gap: 14 }}>
        <header>
          <h1 style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 24, margin: "0 0 4px", fontWeight: 700 }}>
            {glyph(MessageCircleQuestion, PALETTE.textDim, 22)}
            Inquiries
          </h1>
          {listing && (
            <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
              <span>{records} asked {records === 1 ? "inquiry" : "inquiries"}</span>
              <span>{plural(all.length - records, "folder")}</span>
              <span>as {listing.person.name}</span>
            </div>
          )}
        </header>

        {state.denied && (
          <section style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 14 }}>
            Inquiries are read by a person. <Link href="/me" style={{ color: PALETTE.accent }}>Sign in at /me</Link> with your Miadi person token.
          </section>
        )}
        {state.error && <section role="alert" style={{ display: "flex", alignItems: "center", gap: 8, color: FAILED }}>{glyph(TriangleAlert, FAILED)}Could not read /api/inquiries: {state.error}</section>}
        {!listing && !state.denied && !state.error && (
          <section role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: PALETTE.faint }}>{spinner(16)}Reading the connector&apos;s inquiries and the shelf…</section>
        )}

        {listing && (
          <>
            <form role="search" onSubmit={open} style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8, minHeight: 42, padding: "0 4px 0 12px", border: `1px solid ${PALETTE.borderMid}`, borderRadius: 10, background: PALETTE.panel }}>
                {glyph(Search, PALETTE.faint)}
                <input ref={field} aria-label="Search the inquiries by id, words or folder name" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="An id, a folder name or words" enterKeyHint="go" autoComplete="off" spellCheck={false} style={{ flex: "1 1 auto", minWidth: 0, background: "none", border: "none", color: PALETTE.text, fontSize: 14.5, minHeight: 40 }} />
                {query && <IconAction icon={X} label="Clear the search" onClick={() => { setQuery(""); field.current?.focus() }} />}
              </label>
              <div role="group" aria-label="Show" style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {SOURCES.map((s) => (
                  <WordAction key={s.id} icon={s.icon} pressed={source === s.id} onClick={() => setSource(s.id)}>
                    {s.label} <span style={{ fontFamily: FONT_MONO, fontSize: 12 }}>{countOf(s.id)}</span>
                  </WordAction>
                ))}
              </div>
            </form>

            {words.length > 0 && shown.length === 1 && (
              <div role="status" style={{ fontSize: 12.5, color: PALETTE.faint }}>One inquiry matches. Enter opens it.</div>
            )}
            {!shown.length && (
              <div role="status" style={{ fontSize: 14, color: PALETTE.faint, overflowWrap: "anywhere" }}>
                {words.length ? `No inquiry you may read on this host matches "${query.trim()}".` : "No inquiry yet. Inquiries your agents open with open_inquiry, and folders saved on the shelf, appear here."}
              </div>
            )}

            <ul aria-label="Inquiries" style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 6 }}>
              {shown.map((e) => <InquiryRow key={e.ref} e={e} />)}
            </ul>

            <p style={{ fontSize: 12.5, color: PALETTE.faint, margin: "4px 0 0" }}>
              An inquiry opens at <span style={{ fontFamily: FONT_MONO, color: PALETTE.textDim }}>/inquiries/&lt;id&gt;</span>: an asked inquiry by its uuid, a folder by the uuid its name ends with, or by its name. What you may not read is not listed.
            </p>
            {listing.notes.length > 0 && <div style={{ fontSize: 12, color: PALETTE.faint }}>{listing.notes.join(" · ")}</div>}
          </>
        )}
      </div>
    </main>
  )
}
