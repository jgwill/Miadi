"use client"

import { useMemo, useState } from "react"
import type { CSSProperties } from "react"
import {
  DEFAULT_THEME,
  formatBytes,
  iconFor,
  themeVars,
  type EpisodeCapabilitiesView,
  type EpisodeFileView,
  type EpisodeUITheme,
} from "./types.js"

export interface EpisodeFileBrowserProps {
  files: EpisodeFileView[]
  capabilities: EpisodeCapabilitiesView
  /** The file currently open, by `relativePath`. */
  selected?: string | null
  onSelect?: (file: EpisodeFileView) => void
  /** Offered per file when the caller can act on a ceremony. */
  onAttach?: (file: EpisodeFileView) => void
  /** Already attached to the ceremony in context, by `relativePath`. */
  attached?: string[]
  theme?: EpisodeUITheme
  title?: string
  /** Shown when the vessel holds no listable file. */
  emptyLabel?: string
  className?: string
  style?: CSSProperties
}

/**
 * The files in one vessel, as a list a person can act on.
 *
 * It fetches nothing. The host lists the files and says what this person may
 * do; the browser decides only what to show and raises intent. A capability
 * that is absent removes its control rather than disabling it — a button a
 * person can never press is noise, not information.
 */
export function EpisodeFileBrowser({
  files,
  capabilities,
  selected = null,
  onSelect,
  onAttach,
  attached = [],
  theme = DEFAULT_THEME,
  title = "Files in this episode",
  emptyLabel = "This episode folder holds no readable file yet.",
  className,
  style,
}: EpisodeFileBrowserProps) {
  const [query, setQuery] = useState("")

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return files
    return files.filter((file) => file.relativePath.toLowerCase().includes(needle))
  }, [files, query])

  if (!capabilities.browse) return null

  const attachedSet = new Set(attached)

  return (
    <section
      className={["episode-file-browser", className].filter(Boolean).join(" ")}
      style={{ ...themeVars(theme), ...style } as CSSProperties}
      aria-label={title}
    >
      <header className="episode-file-browser-head">
        <h3 className="episode-file-browser-title">{title}</h3>
        <span className="episode-file-browser-count">
          {files.length} {files.length === 1 ? "file" : "files"}
        </span>
      </header>

      {files.length > 6 && (
        <input
          className="episode-file-browser-filter"
          type="search"
          value={query}
          placeholder="Filter by name"
          aria-label="Filter files"
          onChange={(event) => setQuery(event.target.value)}
        />
      )}

      {files.length === 0 ? (
        <p className="episode-file-browser-empty">{emptyLabel}</p>
      ) : (
        <ul className="episode-file-browser-list">
          {shown.map((file) => {
            const isSelected = file.relativePath === selected
            const canOpen = capabilities.read && (file.previewable || file.kind !== "text")
            return (
              <li
                key={file.relativePath}
                className={[
                  "episode-file-row",
                  isSelected ? "is-selected" : "",
                  file.guidance ? "is-guidance" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <button
                  type="button"
                  className="episode-file-open"
                  disabled={!canOpen}
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => onSelect?.(file)}
                >
                  <span className="episode-file-icon" aria-hidden="true">
                    {iconFor(file)}
                  </span>
                  <span className="episode-file-name">{file.relativePath}</span>
                  <span className="episode-file-meta">
                    {formatBytes(file.size)}
                    {file.editable && capabilities.edit ? " · editable" : ""}
                    {file.kind === "document" ? " · download" : ""}
                    {file.guidance ? " · guidance" : ""}
                  </span>
                </button>
                {onAttach && capabilities.attachToCeremony && (
                  <button
                    type="button"
                    className="episode-file-attach"
                    aria-pressed={attachedSet.has(file.relativePath)}
                    title={
                      attachedSet.has(file.relativePath)
                        ? "On this ceremony's table"
                        : "Name this file as being on the ceremony's table"
                    }
                    onClick={() => onAttach(file)}
                  >
                    {attachedSet.has(file.relativePath) ? "on the table" : "attach"}
                  </button>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {!capabilities.read && (
        <p className="episode-file-browser-notice">
          Sign in to read these files. What is here is listed for everyone; what it says is not.
        </p>
      )}
    </section>
  )
}
