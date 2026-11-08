"use client"

import { createContext, useContext, type ReactNode } from "react"
import { DEFAULT_TIDE_ANNOTATE_GRACE_MS } from "@/lib/tide-annotate-config"

/**
 * What the server decided about the annotator for this request, handed to the
 * client tree. app/tide/layout.tsx reads the environment and provides it; any
 * annotator mounted outside that layout gets the defaults.
 */
export interface TideAnnotateConfig {
  graceMs: number
}

const Config = createContext<TideAnnotateConfig>({ graceMs: DEFAULT_TIDE_ANNOTATE_GRACE_MS })

export function TideAnnotateConfigProvider({ graceMs, children }: TideAnnotateConfig & { children: ReactNode }) {
  return <Config.Provider value={{ graceMs }}>{children}</Config.Provider>
}

export function useTideAnnotateConfig(): TideAnnotateConfig {
  return useContext(Config)
}
