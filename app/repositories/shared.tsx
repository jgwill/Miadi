import type React from "react"
import type { HubState } from "@miadi/relational-git-repository-mapper"
import { PALETTE, FONT_MONO, FONT_SANS } from "@/app/chronicle/lib/theme"

/** Why a repository shows no rows: said once, in words a reader can act on. */
export function hubText(hub: HubState): string {
  switch (hub.state) {
    case "no-hub":
      return "No mapping yet: no hub is configured on this host (MIADI_REPOSITORY_MAPPING_HUB)."
    case "no-mapping-yet":
      return `No mapping yet: ${hub.path} holds no .miadi/repository-mapping/ folder.`
    case "unreadable":
      return `The mapping at ${hub.path} does not read (${hub.errors} errors).`
    case "read":
      return `Mapping read from ${hub.hubs.length} hub${hub.hubs.length === 1 ? "" : "s"}: ${hub.errors} errors, ${hub.warnings} warnings.`
  }
}

export function Chip({ children, strong }: { children: React.ReactNode; strong?: boolean }) {
  return (
    <span style={{ display: "inline-block", fontFamily: FONT_MONO, fontSize: 10.5, padding: "1px 7px", borderRadius: 999, background: PALETTE.cardAlt, border: `1px solid ${PALETTE.borderSubtle}`, color: strong ? PALETTE.text : PALETTE.muted, whiteSpace: "nowrap" }}>
      {children}
    </span>
  )
}

export const PAGE_STYLE: React.CSSProperties = { minHeight: "100dvh", background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, padding: "20px 16px 40px" }
export const COLUMN_STYLE: React.CSSProperties = { maxWidth: 980, margin: "0 auto", display: "flex", flexDirection: "column", gap: 14 }

/** What the API answered: the body, or why there is none. */
export async function readApi<T>(url: string): Promise<{ body?: T; denied?: boolean; error?: string; status: number }> {
  try {
    const r = await fetch(url, { credentials: "include", cache: "no-store" })
    if (r.status === 401 || r.status === 403) return { denied: true, status: r.status }
    const body = (await r.json().catch(() => ({}))) as T & { error?: string; message?: string }
    if (!r.ok && r.status !== 404) return { error: body.message ?? body.error ?? `HTTP ${r.status}`, status: r.status }
    return { body, status: r.status }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e), status: 0 }
  }
}
