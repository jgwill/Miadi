"use client"

import { createContext, useContext, type CSSProperties, type ReactNode } from "react"
import type { SeatPlace } from "@miadi/plan-insight/reading"

/** What a host gives the views besides the data: its Markdown, its links, and where things open. Each has a default. */
export interface PlanUiHost {
  /** the plan and the reading. Default: the text as written, with its line breaks */
  renderMarkdown?: (markdown: string, options: { idPrefix: string; small?: boolean }) => ReactNode
  /** a client router's link. Default: `<a>` */
  renderLink?: (link: { href: string; className?: string; style?: CSSProperties; title?: string; label?: string; children: ReactNode }) => ReactNode
  /** a seat that does not run, with a way to reopen it. Default: a line saying it is closed */
  renderSeat?: (place: SeatPlace, who: string) => ReactNode
  /** addresses. A link with no address is not drawn */
  hrefs?: {
    list?: string
    room?: (id: string) => string
    episode?: (episode: { path: string; number?: number }) => string
    seat?: (place: SeatPlace) => string
    audio?: (key: string) => string
  }
  /** where a draft is kept through a reload. Default: `localStorage`, and memory when it is refused */
  storage?: Pick<Storage, "getItem" | "setItem" | "removeItem">
}

const Host = createContext<PlanUiHost>({})
export const HostProvider = Host.Provider
export const useHost = () => useContext(Host)
