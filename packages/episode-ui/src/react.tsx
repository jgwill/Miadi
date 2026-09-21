"use client"

import { useEffect, useRef } from "react"
import type { CSSProperties } from "react"
import { mountEpisodeFiles, type EpisodeFilesHandle, type EpisodeFilesOptions } from "./episode-files.js"

export interface EpisodeFilesProps extends EpisodeFilesOptions {
  className?: string
  style?: CSSProperties
}

/** `mountEpisodeFiles` for a React host. Props flow in on every render; the DOM stays the workspace's. */
export function EpisodeFiles({ className, style, ...options }: EpisodeFilesProps) {
  const root = useRef<HTMLDivElement>(null)
  const handle = useRef<EpisodeFilesHandle | null>(null)

  useEffect(() => {
    if (!root.current) return
    handle.current = mountEpisodeFiles(root.current, options)
    return () => {
      handle.current?.destroy()
      handle.current = null
    }
    // Mounted once; later props arrive through update() below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    handle.current?.update(options)
  })

  return <div ref={root} className={className} style={style} />
}
