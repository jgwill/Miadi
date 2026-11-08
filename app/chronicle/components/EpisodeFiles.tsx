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
 * A `document` (`.html`, `.pdf`, `.svg`) is offered as a download, not a preview: the
 * route serves it with `nosniff` and `Content-Disposition: attachment`. An image
 * is shown inline, and a role holding `upload` adds images under `images/`
 * (jgwill/Miadi#735); the list is read again after each addition.
 *
 * The open file is the room's address: `?file=<path>&mode=preview|source`.
 * A reload, a bookmark or a shared link lands on that file in that mode, and
 * Back returns to the file opened before. Every other parameter (`token`,
 * `attention`) is kept (jgwill/Miadi#687).
 */

import { useEffect, useMemo, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import {
  EpisodeFiles as EpisodeFilesWorkspace,
  httpEpisodeFiles,
  type EpisodeCapabilitiesView,
  type EpisodeFileSelection,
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

const encodePath = (relativePath: string) => relativePath.split("/").map(encodeURIComponent).join("/")

/** An operator token may travel in the URL; carry it as a header from here. */
function credentialHeaders(): Record<string, string> {
  const headers: Record<string, string> = {}
  const token =
    typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("token") : null
  if (token) headers["x-miadi-token"] = token
  return headers
}

/**
 * Write what is shown into the address without a navigation: the page is not
 * fetched again, and Next's `useSearchParams` follows the change.
 */
function writeAddress(selection: EpisodeFileSelection | null, { push }: { push: boolean }) {
  const url = new URL(window.location.href)
  if (selection) url.searchParams.set("file", selection.path)
  else url.searchParams.delete("file")
  if (selection?.mode) url.searchParams.set("mode", selection.mode)
  else url.searchParams.delete("mode")
  if (url.href === window.location.href) return
  if (push) window.history.pushState(null, "", url)
  else window.history.replaceState(null, "", url)
}

/** The address of another file of this room, for a link inside a markdown preview. */
function fileAddress(selection: EpisodeFileSelection): string {
  const url = new URL(window.location.href)
  url.searchParams.set("file", selection.path)
  if (selection.mode) url.searchParams.set("mode", selection.mode)
  else url.searchParams.delete("mode")
  return url.pathname + url.search
}

export function EpisodeFiles({ episode }: { episode: string }) {
  const base = `/api/chronicle/episodes/${encodeURIComponent(episode)}/files`
  const recordsBase = `/api/chronicle/episodes/${encodeURIComponent(episode)}/records`

  const [files, setFiles] = useState<EpisodeFileView[]>([])
  const [capabilities, setCapabilities] = useState<EpisodeCapabilitiesView>(NOTHING)
  const [error, setError] = useState<string>("")
  // Bumped after images are added, so the list is read again from the vessel.
  const [generation, setGeneration] = useState(0)
  // Set once this reader changed the vessel (an image, a record, the cover), so
  // the Land action is offered: committed and pushed with the vessel (A10).
  const [changed, setChanged] = useState(false)
  const [landing, setLanding] = useState<"" | "landing" | string>("")

  const params = useSearchParams()
  const filePath = params.get("file")
  const modeParam = params.get("mode")
  const open = useMemo<EpisodeFileSelection | null>(
    () =>
      filePath
        ? { path: filePath, mode: modeParam === "preview" || modeParam === "source" ? modeParam : undefined }
        : null,
    [filePath, modeParam],
  )

  useEffect(() => {
    let live = true
    fetch(base, { headers: credentialHeaders(), cache: "no-store" })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(String(response.status)))))
      .then((payload) => {
        if (!live) return
        setFiles(payload.files ?? [])
        setCapabilities(payload.capabilities ?? NOTHING)
      })
      // A failed refresh after an upload keeps the list already shown; only a
      // first listing that fails replaces the workspace with the message.
      .catch(() => live && generation === 0 && setError("The files in this episode could not be listed."))
    return () => {
      live = false
    }
  }, [base, generation])

  const router = useRouter()
  const service = useMemo(() => {
    const http = httpEpisodeFiles({
      fileUrl: (file) => `${base}/${encodePath(file.relativePath)}`,
      // POST …/files/images/<name>: offered only to a caller the route also lets write.
      uploadUrl: (relativePath) => `${base}/${encodePath(relativePath)}`,
      recordUrl: (relativePath) => `${recordsBase}/${encodePath(relativePath)}`,
      coverUrl: `/api/chronicle/episodes/${encodeURIComponent(episode)}/cover`,
      headers: credentialHeaders,
    })
    // The cover and the Images card are rendered by the server: read them again after a change.
    return {
      ...http,
      saveRecord: async (...args: Parameters<NonNullable<typeof http.saveRecord>>) => {
        const saved = await http.saveRecord!(...args)
        setChanged(true)
        router.refresh()
        return saved
      },
      setCover: async (...args: Parameters<NonNullable<typeof http.setCover>>) => {
        await http.setCover!(...args)
        setChanged(true)
        router.refresh()
      },
    }
  }, [base, recordsBase, episode, router])

  if (error) return <div style={{ fontSize: 12, color: PALETTE.muted }}>{error}</div>

  async function land() {
    setLanding("landing")
    try {
      const response = await fetch(`/api/chronicle/episodes/${encodeURIComponent(episode)}/land`, {
        method: "POST",
        headers: { "content-type": "application/json", ...credentialHeaders() },
        body: JSON.stringify({
          subject: `ep${/episode-0*(\d+)/.exec(episode)?.[1] ?? "?"}: the vessel landed from the room after images were added`,
          body: "The land door commits the vessel's own files: episode.yaml (the cover), the weave, ceremony notes, and each image under images/ with its record. Landed through POST /api/chronicle/episodes/{ref}/land.\n\nRef: jgwill/Miadi#743",
        }),
      })
      const payload = await response.json().catch(() => ({}))
      const commit = payload?.landing?.commit
      const push = payload?.landing?.push
      if (!response.ok) setLanding(payload?.message ?? `Not landed (HTTP ${response.status}).`)
      else if (commit?.state === "committed") {
        setLanding(`Landed${commit.sha ? ` as ${String(commit.sha).slice(0, 8)}` : ""}${push?.state === "pushed" ? " and pushed" : push?.state ? `, push ${push.state}` : ""}.`)
        setChanged(false)
      } else setLanding(commit?.observed ?? "Nothing to land.")
    } catch (failure) {
      setLanding(failure instanceof Error ? failure.message : "Not landed.")
    }
  }

  return (
    <>
    <EpisodeFilesWorkspace
      files={files}
      capabilities={capabilities}
      service={service}
      theme={THEME}
      title="Ledger & documents"
      open={open}
      onSelectionChange={writeAddress}
      fileHref={fileAddress}
      onFilesAdded={() => {
        setGeneration((n) => n + 1)
        setChanged(true)
        router.refresh()
      }}
    />
    {(changed || (landing && landing !== "landing")) && capabilities.edit && (
      <div data-land style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 8, fontSize: 12, color: PALETTE.textDim2 }}>
        {changed && (
          <button
            type="button"
            onClick={() => void land()}
            disabled={landing === "landing"}
            style={{ minHeight: 36, padding: "4px 12px", background: "transparent", color: PALETTE.accent, border: `1px solid ${PALETTE.accent}`, borderRadius: 8, font: "inherit", cursor: "pointer" }}
          >
            {landing === "landing" ? "Landing…" : "Land the images in the chronicle"}
          </button>
        )}
        {landing && landing !== "landing" && <span role="status">{landing}</span>}
      </div>
    )}
    </>
  )
}
