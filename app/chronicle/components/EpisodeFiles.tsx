"use client"

/**
 * Chronicle host adapter for @miadi/episode-ui.
 *
 * The package owns the files workspace — list, markdown preview, CodeMirror
 * editor, full screen, conflict-aware save — and gmtermux mounts the same one.
 * This adapter alone knows Miadi's routes, its credential carrier and the
 * chronicle palette — the same division `EpisodeAttention` uses for `@miadi/attention-ui`.
 *
 * It replaces the "Ledger & documents" card, which listed each file as three
 * spans and gave a reader nothing to open (jgwill/Miadi#653, child of #583).
 *
 * A `document` (`.html`, `.pdf`) is offered as a download, not a preview: the
 * route serves it with `nosniff` and `Content-Disposition: attachment`.
 */

import { useEffect, useMemo, useState } from "react"
import {
  EpisodeFiles as EpisodeFilesWorkspace,
  httpEpisodeFiles,
  type EpisodeCapabilitiesView,
  type EpisodeFileView,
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
  const [error, setError] = useState<string>("")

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

  const service = useMemo(
    () =>
      httpEpisodeFiles({
        fileUrl: (file) => `${base}/${file.relativePath.split("/").map(encodeURIComponent).join("/")}`,
        headers: credentialHeaders,
      }),
    [base],
  )

  if (error) return <div style={{ fontSize: 12, color: PALETTE.muted }}>{error}</div>

  return (
    <EpisodeFilesWorkspace
      files={files}
      capabilities={capabilities}
      service={service}
      theme={THEME}
      title="Ledger & documents"
    />
  )
}
