"use client"

/**
 * One woven artefact, read in the room's reading column. The episode holds a
 * copy of the artefact under inquiry/<artefact>/, so its documents come
 * through the room's own file door (listing and text reads), with the same
 * gates as every other file in the room. jgwill/Miadi#722.
 */

import { useEffect, useMemo, useState } from "react"
import { MarkdownDocument } from "@/components/markdown/markdown-document"
import { PALETTE, FONT_MONO, PROSE_VARS } from "../lib/theme"

export interface InquiryToRead {
  artefact: string
  issue?: string
  issue_url?: string
}

interface ListedFile {
  relativePath: string
  name: string
  kind: string
  previewable: boolean
}

/** The document an artefact is entered by, when it has one. */
const ENTRANCES = [/^readme\.md$/i, /^agents\.md$/i, /^inquiry_context/i, /\.md$/i]

function entranceOf(files: ListedFile[], prefix: string): string | null {
  const top = files.filter((f) => !f.relativePath.slice(prefix.length).includes("/"))
  for (const pattern of ENTRANCES) {
    const hit = top.find((f) => pattern.test(f.name)) ?? files.find((f) => pattern.test(f.name))
    if (hit) return hit.relativePath
  }
  return files[0]?.relativePath ?? null
}

/** A viewer key may travel in the room's URL; the file door reads it as a header. */
function credentialHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : null
  return token ? { "x-miadi-token": token } : {}
}

const filesApi = (episode: string) => `/api/chronicle/episodes/${encodeURIComponent(episode)}/files`

export function InquiryReader({ episode, inquiry, onClose }: { episode: string; inquiry: InquiryToRead; onClose: () => void }) {
  const prefix = `inquiry/${inquiry.artefact}/`
  const [files, setFiles] = useState<ListedFile[] | null>(null)
  const [chosen, setChosen] = useState<string | null>(null)
  const [text, setText] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    setFiles(null)
    setChosen(null)
    setError(null)
    fetch(filesApi(episode), { credentials: "include", cache: "no-store", headers: credentialHeaders() })
      .then(async (r) => {
        const body = (await r.json().catch(() => ({}))) as { files?: ListedFile[]; message?: string }
        if (!r.ok) throw new Error(body.message ?? `HTTP ${r.status}`)
        return (body.files ?? []).filter((f) => f.relativePath.startsWith(prefix) && f.name !== ".weave.yaml")
      })
      .then((found) => {
        if (!live) return
        setFiles(found)
        setChosen(entranceOf(found.filter((f) => f.previewable), prefix))
      })
      .catch((e) => live && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      live = false
    }
  }, [episode, prefix])

  useEffect(() => {
    if (!chosen) return
    let live = true
    setText(null)
    const path = chosen.split("/").map(encodeURIComponent).join("/")
    fetch(`${filesApi(episode)}/${path}`, { credentials: "include", cache: "no-store", headers: credentialHeaders() })
      .then(async (r) => {
        const body = (await r.json().catch(() => ({}))) as { content?: string; message?: string }
        if (!r.ok) throw new Error(body.message ?? `HTTP ${r.status}`)
        return body.content ?? ""
      })
      .then((content) => live && setText(content))
      .catch((e) => live && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      live = false
    }
  }, [episode, chosen])

  const readable = useMemo(() => (files ?? []).filter((f) => f.previewable), [files])
  const others = (files ?? []).length - readable.length

  return (
    <div data-inquiry-reader={inquiry.artefact}>
      <div style={{ display: "flex", alignItems: "flex-start", gap: 12, marginBottom: 14 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 12, fontWeight: 800, textTransform: "uppercase", letterSpacing: "0.06em", color: PALETTE.muted }}>Artefact</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: PALETTE.text, overflowWrap: "anywhere", marginTop: 4 }}>{inquiry.artefact}</div>
          <div style={{ fontFamily: FONT_MONO, fontSize: 11.5, color: PALETTE.muted, marginTop: 4 }}>
            {inquiry.issue_url ? (
              <a href={inquiry.issue_url} target="_blank" rel="noreferrer" style={{ color: PALETTE.accent }}>
                issue {inquiry.issue ?? inquiry.issue_url}
              </a>
            ) : (
              <span>no issue recorded</span>
            )}
            <span> · copy held in {prefix}</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          style={{ padding: "5px 10px", borderRadius: 7, fontSize: 12, background: "transparent", color: PALETTE.muted, border: `1px solid ${PALETTE.border}`, fontFamily: "inherit", cursor: "pointer" }}
        >
          Close
        </button>
      </div>

      {readable.length > 1 && (
        <div role="tablist" aria-label="Documents in this artefact" style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 16 }}>
          {readable.map((f) => {
            const on = f.relativePath === chosen
            return (
              <button
                key={f.relativePath}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setChosen(f.relativePath)}
                style={{
                  padding: "4px 9px",
                  borderRadius: 6,
                  fontFamily: FONT_MONO,
                  fontSize: 11.5,
                  cursor: "pointer",
                  background: on ? PALETTE.card : "transparent",
                  color: on ? PALETTE.text : PALETTE.muted,
                  border: `1px solid ${on ? PALETTE.accent : PALETTE.border}`,
                }}
              >
                {f.relativePath.slice(prefix.length)}
              </button>
            )
          })}
        </div>
      )}

      {error && <div style={{ fontSize: 13, color: PALETTE.accentSoft }}>The artefact could not be read: {error}</div>}
      {!error && files === null && <div style={{ fontSize: 13, color: PALETTE.muted }}>Reading the artefact…</div>}
      {!error && files !== null && readable.length === 0 && (
        <div style={{ fontSize: 13, color: PALETTE.muted2, fontStyle: "italic" }}>This artefact's copy holds no document the room can show.</div>
      )}
      {!error && chosen && text === null && <div style={{ fontSize: 13, color: PALETTE.muted }}>Opening {chosen.slice(prefix.length)}…</div>}
      {!error && chosen && text !== null &&
        (chosen.toLowerCase().endsWith(".md") ? (
          <MarkdownDocument pageTitle={inquiry.artefact} idPrefix="inquiry-" style={PROSE_VARS}>
            {text}
          </MarkdownDocument>
        ) : (
          <pre style={{ whiteSpace: "pre-wrap", fontFamily: FONT_MONO, fontSize: 12.5, color: PALETTE.textDim, margin: 0 }}>{text}</pre>
        ))}
      {others > 0 && (
        <div style={{ marginTop: 18, fontSize: 11.5, color: PALETTE.muted }}>
          {others} more file{others === 1 ? "" : "s"} in this artefact open from the Files list.
        </div>
      )}
    </div>
  )
}
