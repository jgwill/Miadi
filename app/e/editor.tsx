"use client"

/**
 * /e host adapter for @miadi/episode-ui (jgwill/Miadi#710).
 *
 * The chronicle's files workspace, in its single-file layout: CodeMirror,
 * markdown preview, full screen, Ctrl/Cmd-S, and the save that carries the
 * revision it was read at so a conflict keeps the draft. This adapter knows
 * only the /e routes.
 *
 * The file's workspace path is its absolute path, so a relative link in the
 * preview resolves from the file's own folder to another absolute path, which
 * `outsideFileHref` opens in /e when it is editable and in /v/asset otherwise.
 * The mode (preview or source) is written into the address.
 */

import { useMemo } from "react"
import {
  EpisodeFiles,
  httpEpisodeFiles,
  type EpisodeFileSelection,
  type EpisodeFileView,
  type FileMode,
} from "@miadi/episode-ui"
import "@miadi/episode-ui/styles.css"

const EDITABLE = /\.(md|markdown|html?)$/i

function writeMode(selection: EpisodeFileSelection | null) {
  if (!selection?.mode) return
  const url = new URL(window.location.href)
  url.searchParams.set("mode", selection.mode)
  if (url.href !== window.location.href) window.history.replaceState(null, "", url)
}

function outsideFileHref(target: string): string {
  const absolute = target.startsWith("/") ? target : `/${target}`
  if (EDITABLE.test(absolute)) return `/e?p=${encodeURIComponent(absolute)}`
  return `/v/asset${absolute.split("/").map(encodeURIComponent).join("/")}`
}

export function FileEditor({
  filePath,
  size,
  modifiedAt,
  mode,
}: {
  filePath: string
  size: number
  modifiedAt: string
  mode?: FileMode
}) {
  const files = useMemo<EpisodeFileView[]>(
    () => [
      {
        relativePath: filePath,
        name: filePath.split("/").pop() ?? filePath,
        kind: "text",
        size,
        modifiedAt,
        previewable: true,
        editable: true,
        guidance: false,
      },
    ],
    [filePath, size, modifiedAt],
  )
  const service = useMemo(
    () => httpEpisodeFiles({ fileUrl: () => `/api/e/file?p=${encodeURIComponent(filePath)}` }),
    [filePath],
  )
  const open = useMemo(() => ({ path: filePath, mode: mode ?? "source" }), [filePath, mode])

  return (
    <EpisodeFiles
      files={files}
      service={service}
      capabilities={{ read: true, edit: true }}
      layout="single"
      title={filePath}
      open={open}
      onSelectionChange={writeMode}
      outsideFileHref={outsideFileHref}
    />
  )
}
