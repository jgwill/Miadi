"use client"

/**
 * Chronicle host adapter for @miadi/episode-ui.
 *
 * The package owns the browser, the viewer and the conflict-aware editor. This
 * adapter alone knows Miadi's routes, its credential carrier and the chronicle
 * palette — the same division `EpisodeAttention` uses for `@miadi/attention-ui`.
 *
 * It replaces the "Ledger & documents" card, which listed each file as three
 * spans and gave a reader nothing to open (jgwill/Miadi#653, child of #583).
 *
 * A `document` (`.html`, `.pdf`) is offered as a download, not a preview: the
 * route serves it with `nosniff` and `Content-Disposition: attachment`, and the
 * inline viewer at `/v` is not linked until jgwill/Miadi#652 is decided.
 */

import { useCallback, useEffect, useState } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import {
  EpisodeFileBrowser,
  EpisodeTextEditor,
  EpisodeTextViewer,
  type EpisodeCapabilitiesView,
  type EpisodeFileView,
  type EpisodeTextView,
  type EpisodeUITheme,
} from "@miadi/episode-ui"
import "@miadi/episode-ui/styles.css"
import { PALETTE, FONT_MONO } from "../lib/theme"

const THEME: EpisodeUITheme = {
  background: PALETTE.bg,
  card: PALETTE.card,
  text: PALETTE.text,
  textDim: PALETTE.textDim2,
  muted: PALETTE.muted,
  accent: PALETTE.accent,
  border: PALETTE.border,
  success: "#5ac37d",
  warning: "#e0a458",
  mono: FONT_MONO,
}

const NOTHING: EpisodeCapabilitiesView = {
  browse: true,
  read: false,
  edit: false,
  upload: false,
  attachCapture: false,
  writeCeremonyNote: false,
  attachToCeremony: false,
}

/** An operator token may travel in the URL; carry it as a header from here. */
function credentialHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  const token =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : null
  if (token) headers["x-miadi-token"] = token
  return headers
}

export function EpisodeFiles({ episode }: { episode: string }) {
  const base = `/api/chronicle/episodes/${encodeURIComponent(episode)}/files`

  const [files, setFiles] = useState<EpisodeFileView[]>([])
  const [capabilities, setCapabilities] = useState<EpisodeCapabilitiesView>(NOTHING)
  const [selected, setSelected] = useState<EpisodeFileView | null>(null)
  const [loaded, setLoaded] = useState<EpisodeTextView | null>(null)
  const [error, setError] = useState<string>("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let live = true
    fetch(base, { headers: credentialHeaders(), cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((payload) => {
        if (!live) return
        setFiles(payload.files ?? [])
        setCapabilities(payload.capabilities ?? NOTHING)
      })
      .catch(() => live && setError("The files in this episode could not be listed."))
    return () => {
      live = false
    }
  }, [base])

  const fileUrl = useCallback(
    (file: EpisodeFileView) =>
      `${base}/${file.relativePath.split("/").map(encodeURIComponent).join("/")}`,
    [base],
  )

  const open = useCallback(
    async (file: EpisodeFileView) => {
      setError("")
      if (file.kind !== "text") {
        // The route answers a document as a download and media as a byte range;
        // either way the browser owns it from here.
        window.open(fileUrl(file), "_blank", "noopener,noreferrer")
        return
      }
      setSelected(file)
      setLoaded(null)
      setBusy(true)
      try {
        const response = await fetch(fileUrl(file), { headers: credentialHeaders(), cache: "no-store" })
        if (!response.ok) throw new Error(String(response.status))
        setLoaded(await response.json())
      } catch {
        setError(`${file.relativePath} could not be read.`)
        setSelected(null)
      } finally {
        setBusy(false)
      }
    },
    [fileUrl],
  )

  const save = useCallback(
    async (content: string, expectedRevision: string) => {
      if (!selected) return { ok: false, message: "No file is open." }
      const response = await fetch(fileUrl(selected), {
        method: "PUT",
        headers: { "content-type": "application/json", ...credentialHeaders() },
        body: JSON.stringify({ content, expectedRevision }),
      })
      const payload = await response.json().catch(() => ({}))
      if (response.ok) {
        setLoaded(payload)
        return { ok: true, message: "Saved." }
      }
      if (response.status === 409 && payload.currentRevision) {
        return { ok: false, conflict: { currentRevision: payload.currentRevision }, message: payload.message }
      }
      return { ok: false, message: payload.message ?? `It could not be saved (${response.status}).` }
    },
    [fileUrl, selected],
  )

  const reload = useCallback(() => {
    if (selected) void open(selected)
  }, [open, selected])

  if (error && files.length === 0) {
    return <div style={{ fontSize: 12, color: PALETTE.muted }}>{error}</div>
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <EpisodeFileBrowser
        files={files}
        capabilities={capabilities}
        selected={selected?.relativePath ?? null}
        onSelect={(file) => void open(file)}
        theme={THEME}
        title="Ledger & documents"
      />

      {busy && <div style={{ fontSize: 12, color: PALETTE.muted }}>Opening…</div>}
      {error && files.length > 0 && <div style={{ fontSize: 12, color: "#e0a458" }}>{error}</div>}

      {selected && loaded && (
        selected.editable && capabilities.edit ? (
          <EpisodeTextEditor
            file={selected.relativePath}
            loaded={loaded}
            onSave={save}
            onReload={reload}
            theme={THEME}
          />
        ) : (
          <EpisodeTextViewer
            file={selected.relativePath}
            loaded={loaded}
            theme={THEME}
            renderMarkdown={(source) => <ReactMarkdown remarkPlugins={[remarkGfm]}>{source}</ReactMarkdown>}
          />
        )
      )}
    </div>
  )
}
