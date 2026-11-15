"use client"

/**
 * One inquiry on its own page, opened by its id: what was asked (a record's question, intention
 * and role) or what a folder holds (its document, read in place through /api/research/reports),
 * the folders that answer it or the inquiries a folder answers, the records that cite it, and what
 * it cites, each opening where it lives. The look is skills/miadi-ui-signature. jgwill/Miadi#876.
 */

import { useEffect, useState } from "react"
import type React from "react"
import Link from "next/link"
import { ArrowUpRight, BookOpen, Check, ChevronDown, ChevronLeft, ChevronRight, ChevronUp, CircleSlash, Copy, FileSearch, FileText, Search, TriangleAlert } from "lucide-react"
import type { InquiryDetail } from "@/lib/inquiries"
import { ROW, ROW_CLASS } from "@/app/chronicle/components/Reference"
import { FONT_MONO, PALETTE, PROSE_VARS } from "@/app/chronicle/lib/theme"
import { COLUMN_STYLE, PAGE_STYLE, readApi } from "@/app/repositories/shared"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { readableMarkdown } from "@/lib/research-digest"
import { ACCESS_WORDS, FAILED, IconAction, STANDING, dayOnly, entryKind, glyph, inquiryHref, kindOf, plural, refTarget, short, spinner, when, type CitingRecord, type InquiryEntry } from "../parts"

type Detail = InquiryDetail & { record_page_base: string; error?: string; message?: string }

interface FolderRead {
  markdown?: string
  file?: string
  files?: Array<{ path: string; bytes: number; readable: boolean }>
  error?: string
  message?: string
}

const kb = (bytes: number) => (bytes < 1024 ? `${bytes} B` : `${Math.round(bytes / 1024)} KB`)

const SECTION: React.CSSProperties = { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 }
const HEADING: React.CSSProperties = { display: "flex", alignItems: "baseline", gap: 8, fontSize: 13.5, fontWeight: 600, color: PALETTE.textDim, margin: "6px 0 0" }

function Heading({ children, count }: { children: React.ReactNode; count?: number }) {
  return (
    <h2 style={HEADING}>
      {children}
      {count !== undefined && <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint }}>{count}</span>}
    </h2>
  )
}

/** Another inquiry or folder, opening its own page here. */
function EntryRow({ e }: { e: InquiryEntry }) {
  const kind = entryKind(e)
  const state = STANDING[e.standing]
  return (
    <Link href={inquiryHref(e.id)} className={`${ROW_CLASS} miadi-press`} title={`${e.ref}: open its page`} aria-label={`${kind.label} ${short(e.id)}, ${e.title}: open its page`} style={{ ...ROW, color: PALETTE.text, textDecoration: "none" }}>
      <span title={`${state.label}: ${e.status}`} style={{ display: "inline-flex", flex: "0 0 auto" }}>{glyph(state.icon, state.color)}</span>
      <span style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minWidth: 0, padding: "4px 0" }}>
        <span style={{ fontSize: 13.5, color: PALETTE.accent, overflowWrap: "anywhere" }}>{e.title}</span>
        <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>{glyph(kind.icon, PALETTE.faint, 13)}{kind.label.toLowerCase()}</span>
          <span style={{ color: PALETTE.textDim }} title={e.id}>{short(e.id)}</span>
          {e.at && <span>{dayOnly(e.at)}</span>}
        </span>
      </span>
      <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>{glyph(ChevronRight, PALETTE.accent)}</span>
    </Link>
  )
}

/** A record that cites the inquiry, opening on the connector's page, which asks for the reader's person token. */
function CitingRow({ r, base }: { r: CitingRecord; base: string }) {
  const kind = kindOf(r.kind)
  const state = STANDING[r.standing]
  const here = r.kind === "inquiry"
  const href = here ? inquiryHref(r.ref.slice("inquiry:".length)) : `${base}/${encodeURIComponent(r.ref)}`
  const body = (
    <>
      <span title={`${state.label}: ${r.status}`} style={{ display: "inline-flex", flex: "0 0 auto" }}>{glyph(state.icon, state.color)}</span>
      <span style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", minWidth: 0, padding: "4px 0" }}>
        <span style={{ fontSize: 13.5, color: PALETTE.accent, overflowWrap: "anywhere" }}>{r.title}</span>
        <span className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.faint }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 5 }}>{glyph(kind.icon, PALETTE.faint, 13)}{kind.label.toLowerCase()}</span>
          <span style={{ color: PALETTE.textDim }}>{r.status}</span>
          {r.by && <span>{r.by}</span>}
          <span>{dayOnly(r.at)}</span>
        </span>
      </span>
      <span style={{ width: 34, height: 34, display: "grid", placeItems: "center", flex: "0 0 auto" }}>{glyph(here ? ChevronRight : ArrowUpRight, PALETTE.accent)}</span>
    </>
  )
  const style = { ...ROW, color: PALETTE.text, textDecoration: "none" }
  return here ? (
    <Link href={href} className={`${ROW_CLASS} miadi-press`} title={`${r.ref}: open its page`} aria-label={`${kind.label}, ${r.title}: open its page`} style={style}>{body}</Link>
  ) : (
    <a href={href} target="_blank" rel="noreferrer" className={`${ROW_CLASS} miadi-press`} title={`${r.ref}: opens on the connector, which asks for your Miadi person token`} aria-label={`${kind.label}, ${r.title}, ${r.status}: open it on the connector in a new tab`} style={style}>{body}</a>
  )
}

/** One reference it cites: its kind, the reference cut at its start, and where it opens. */
function RefRow({ value, base }: { value: string; base: string }) {
  const t = refTarget(value, base)
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    await navigator.clipboard?.writeText(value).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  // Gold only where it opens: the address is the link, and an address that opens nothing stays dim.
  const address: React.CSSProperties = { flex: "1 1 auto", minWidth: 0, fontFamily: FONT_MONO, fontSize: 12.5, color: t.href ? PALETTE.accent : PALETTE.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left", textDecoration: "none" }
  const label = t.external ? `Open ${value} in a new tab` : `Open ${value}`
  const text = `\u200e${value}\u200e`
  return (
    <li className={ROW_CLASS} style={{ ...ROW, listStyle: "none" }}>
      {glyph(t.icon, PALETTE.textDim, 15)}
      <span title={t.kind} style={{ flex: "0 0 auto", width: 92, fontSize: 12.5, color: PALETTE.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{t.kind}</span>
      {t.href && !t.external ? (
        <Link href={t.href} className="miadi-press" title={value} aria-label={label} style={address}>{text}</Link>
      ) : t.href ? (
        <a href={t.href} target="_blank" rel="noreferrer" className="miadi-press" title={value} aria-label={label} style={address}>{text}</a>
      ) : (
        <span title={value} style={address}>{text}</span>
      )}
      <IconAction icon={copied ? Check : Copy} label={copied ? "Copied" : `Copy ${value}`} onClick={copy} />
      {t.href ? <IconAction icon={t.external ? ArrowUpRight : ChevronRight} label={label} href={t.href} external={t.external} /> : <span style={{ width: 34, flex: "0 0 auto" }} />}
    </li>
  )
}

/** A folder's document read in place, and its other files, through the same reader as My Research. */
function FolderText({ artefact }: { artefact: string }) {
  const [file, setFile] = useState<string | undefined>()
  const [read, setRead] = useState<FolderRead | null>(null)
  useEffect(() => {
    setRead(null)
    const q = file ? `?file=${encodeURIComponent(file)}` : ""
    fetch(`/api/research/reports/${encodeURIComponent(artefact)}${q}`, { credentials: "include", cache: "no-store" })
      .then(async (r) => {
        const b = (await r.json().catch(() => ({}))) as FolderRead
        setRead(r.ok ? b : { error: b.message ?? b.error ?? `HTTP ${r.status}` })
      })
      .catch((e) => setRead({ error: String(e) }))
  }, [artefact, file])
  if (!read) return <div role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: PALETTE.faint }}>{spinner()}Opening the folder…</div>
  const files = read.files ?? []
  const shown = read.markdown !== undefined ? readableMarkdown(read.markdown) : null
  return (
    <div style={SECTION}>
      {read.error && <div role="alert" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, color: FAILED }}>{glyph(TriangleAlert, FAILED, 15)}Could not open it: {read.error}</div>}
      {files.length > 1 && (
        <ul aria-label="Files in the folder" style={{ listStyle: "none", margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
          {files.map((f) => {
            const current = f.path === read.file
            return (
              <li key={f.path} className={ROW_CLASS} style={{ ...ROW, borderColor: current ? PALETTE.accent : PALETTE.borderMid }}>
                {glyph(FileText, PALETTE.faint, 15)}
                <span title={f.path} style={{ flex: "1 1 auto", minWidth: 0, fontFamily: FONT_MONO, fontSize: 12.5, color: current ? PALETTE.text : PALETTE.textDim, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}>{`‎${f.path}‎`}</span>
                <span style={{ fontFamily: FONT_MONO, fontSize: 12, color: PALETTE.faint, flex: "0 0 auto" }}>{kb(f.bytes)}</span>
                {f.readable ? (current ? <span style={{ width: 34, flex: "0 0 auto" }} /> : <IconAction icon={BookOpen} label={`Read ${f.path}`} onClick={() => setFile(f.path)} />) : <span title="Only text files open here" style={{ width: 34, flex: "0 0 auto", display: "inline-flex", justifyContent: "center" }}>{glyph(CircleSlash, PALETTE.faint, 15)}</span>}
              </li>
            )
          })}
        </ul>
      )}
      {read.markdown !== undefined ? (
        <div style={{ background: PALETTE.panelAlt, border: `1px solid ${PALETTE.borderSubtle}`, borderRadius: 10, padding: "4px 16px", overflowX: "auto" }}>
          {read.file && !/\.(md|markdown)$/i.test(read.file) ? (
            <pre style={{ fontFamily: FONT_MONO, fontSize: 12.5, whiteSpace: "pre-wrap", overflowWrap: "anywhere", color: PALETTE.textDim }}>{read.markdown}</pre>
          ) : (
            <MarkdownDocument header={false} idPrefix={`inquiry-${artefact.slice(0, 12)}-`} style={PROSE_VARS}>
              {shown?.markdown ?? ""}
            </MarkdownDocument>
          )}
        </div>
      ) : !read.error && !files.length ? (
        <div style={{ fontSize: 13.5, color: PALETTE.faint }}>This folder holds no file to read.</div>
      ) : null}
    </div>
  )
}

export function InquiryView({ id }: { id: string }) {
  const [detail, setDetail] = useState<Detail | null>(null)
  const [state, setState] = useState<{ denied?: boolean; error?: string; missing?: boolean }>({})
  const [copied, setCopied] = useState(false)
  const [whole, setWhole] = useState(false)

  useEffect(() => {
    setDetail(null)
    setState({})
    readApi<Detail>(`/api/inquiries/${encodeURIComponent(id)}`).then((r) => {
      if (r.status === 404) setState({ missing: true })
      else if (r.body && !r.denied) setDetail(r.body)
      else setState({ denied: r.denied, error: r.error })
    })
  }, [id])

  const copy = async (text: string) => {
    await navigator.clipboard?.writeText(text).catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  const e = detail?.entry
  const kind = e ? entryKind(e) : null
  const state_ = e ? STANDING[e.standing] : null
  const mine = e?.access === "author" || e?.access === "owner"
  const asked = e?.source === "record" ? e.text : undefined
  // What it cites, then its issue and the episodes a folder is woven into, once each.
  // What answers it, or what it answers, has its own rows above and is not listed again.
  const shown = new Set(detail?.related.map((r) => r.ref) ?? [])
  const cites = e ? [...e.refs, ...(e.issue ? [e.issue] : []), ...e.episodes.map((n) => `miadi-chronicle://${n}`)].filter((r, i, all) => all.indexOf(r) === i && !shown.has(r)) : []
  // A long question is held to four lines until the person opens it whole.
  const long = (asked?.length ?? 0) > 240

  return (
    <main style={PAGE_STYLE}>
      <div style={{ ...COLUMN_STYLE, maxWidth: 880, gap: 14 }}>
        <Link href="/inquiries" className="miadi-press" style={{ alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 6, minHeight: 34, padding: "0 10px 0 6px", borderRadius: 8, fontSize: 13.5, color: PALETTE.textDim, textDecoration: "none" }}>
          {glyph(ChevronLeft, PALETTE.textDim, 16)}
          Inquiries
        </Link>

        {state.denied && (
          <section style={{ background: PALETTE.card, border: `1px solid ${PALETTE.border}`, borderRadius: 10, padding: 14 }}>
            Inquiries are read by a person. <Link href="/me" style={{ color: PALETTE.accent }}>Sign in at /me</Link> with your Miadi person token.
          </section>
        )}
        {state.error && <section role="alert" style={{ display: "flex", alignItems: "center", gap: 8, color: FAILED }}>{glyph(TriangleAlert, FAILED)}Could not read the inquiry: {state.error}</section>}
        {state.missing && (
          <section role="status" style={{ display: "flex", alignItems: "flex-start", gap: 8, fontSize: 14, color: PALETTE.textDim, overflowWrap: "anywhere" }}>
            <span style={{ display: "inline-flex", paddingTop: 2 }}>{glyph(CircleSlash, PALETTE.textDim)}</span>
            <span>
              No inquiry <span title={id} style={{ fontFamily: FONT_MONO, color: PALETTE.text }}>{id}</span> that you may read on this host. An inquiry its author has not shared with you does not open here. <Link href={`/inquiries?q=${encodeURIComponent(id)}`} className="miadi-press" style={{ display: "inline-flex", alignItems: "center", gap: 6, color: PALETTE.accent, textDecoration: "none", whiteSpace: "nowrap" }}>{glyph(Search, PALETTE.accent, 15)}Search the inquiries</Link>
            </span>
          </section>
        )}
        {!detail && !state.denied && !state.error && !state.missing && (
          <section role="status" style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: PALETTE.faint }}>{spinner(16)}Opening the inquiry…</section>
        )}

        {detail && e && kind && state_ && (
          <>
            <header style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {/* An asked inquiry is its question: the heading is the question, held to four lines until opened whole. */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10, minWidth: 0 }}>
                <span style={{ display: "inline-flex", paddingTop: 3 }}>{glyph(kind.icon, PALETTE.textDim, 22)}</span>
                <h1 style={{ flex: "1 1 auto", minWidth: 0, fontSize: asked ? 17 : 22, lineHeight: 1.45, margin: 0, fontWeight: asked ? 600 : 700, overflowWrap: "anywhere", whiteSpace: "pre-wrap", ...(long && !whole ? { display: "-webkit-box", WebkitLineClamp: 4, WebkitBoxOrient: "vertical", overflow: "hidden" } : {}) }}>
                  {asked ?? e.title}
                </h1>
                {long && <IconAction icon={whole ? ChevronUp : ChevronDown} label={whole ? "Hold the question to four lines" : "Show the whole question"} onClick={() => setWhole(!whole)} expanded={whole} />}
              </div>
              <div className="miadi-facts" style={{ display: "flex", flexWrap: "wrap", alignItems: "center", fontSize: 12, fontFamily: FONT_MONO, color: PALETTE.faint }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: PALETTE.textDim }}>{glyph(state_.icon, state_.color, 14)}{e.status}</span>
                {e.by && <span>{e.by}</span>}
                {e.at && <span>{when(e.at)}</span>}
                {e.circle && <span>{e.circle}</span>}
                {e.visibility && <span>{e.visibility}</span>}
                <span>{ACCESS_WORDS[e.access]}</span>
              </div>
            </header>

            <div className={ROW_CLASS} style={{ ...ROW }}>
              <span style={{ flex: "0 0 auto", fontSize: 12.5, color: PALETTE.textDim }}>{kind.label.toLowerCase()}</span>
              <span title={e.ref} style={{ flex: "1 1 auto", minWidth: 0, fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", direction: "rtl", textAlign: "left" }}>{`‎${e.ref.slice(e.ref.indexOf(":") + 1)}‎`}</span>
              <IconAction icon={copied ? Check : Copy} label={copied ? "Copied" : `Copy ${e.ref}`} onClick={() => copy(e.ref)} />
              {mine && <IconAction icon={FileSearch} label="Open it in My Research" href={`/research?ref=${encodeURIComponent(e.ref)}`} />}
              {e.source === "record" && <IconAction icon={ArrowUpRight} label="Open the record on the connector, which asks for your person token, in a new tab" href={`${detail.record_page_base}/${encodeURIComponent(e.ref)}`} external />}
            </div>

            {detail.fields.length > 0 && (
              <dl style={{ margin: 0, display: "flex", flexDirection: "column", gap: 10 }}>
                {detail.fields.map((f) => (
                  <div key={f.label} style={{ display: "flex", flexDirection: "column", gap: 3, minWidth: 0 }}>
                    <dt style={{ fontSize: 12.5, color: PALETTE.faint }}>{f.label}</dt>
                    <dd style={{ margin: 0, fontSize: 14, color: PALETTE.textDim, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{f.text}</dd>
                  </div>
                ))}
              </dl>
            )}

            {detail.related.length > 0 && (
              <section aria-label={e.source === "record" ? "Folders that answer it" : "Inquiries it answers"} style={SECTION}>
                <Heading count={detail.related.length}>{e.source === "record" ? "Answered by" : "Answers"}</Heading>
                {detail.related.map((r) => <EntryRow key={r.ref} e={r} />)}
              </section>
            )}

            {cites.length > 0 && (
              <section aria-label="What it cites" style={SECTION}>
                <Heading count={cites.length}>It cites</Heading>
                <ul style={{ margin: 0, padding: 0, display: "flex", flexDirection: "column", gap: 4 }}>
                  {cites.map((r) => <RefRow key={r} value={r} base={detail.record_page_base} />)}
                </ul>
              </section>
            )}

            {e.source === "folder" && e.artefact && (
              <section aria-label="What the folder holds" style={SECTION}>
                <h2 style={HEADING}>
                  Folder
                  {detail.folder && (
                    <span className="miadi-facts" style={{ display: "inline-flex", flexWrap: "wrap", fontFamily: FONT_MONO, fontSize: 12, fontWeight: 400, color: PALETTE.faint }}>
                      <span>{plural(detail.folder.files, "file")}</span>
                      <span>{plural(detail.folder.words, "word")}</span>
                    </span>
                  )}
                </h2>
                <FolderText artefact={e.artefact} />
              </section>
            )}

            {detail.cited_by.length > 0 && (
              <section aria-label="Records that cite it" style={SECTION}>
                <Heading count={detail.cited_by.length}>Cited by</Heading>
                {detail.cited_by.map((r) => <CitingRow key={r.ref} r={r} base={detail.record_page_base} />)}
              </section>
            )}

          </>
        )}
      </div>
    </main>
  )
}
