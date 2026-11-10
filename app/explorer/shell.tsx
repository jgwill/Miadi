// The explorer host's page frame: the Chronicle's ground and type, sized for a phone first.
// Ref: jgwill/Miadi#966.
import Link from "next/link"
import type { ReactNode } from "react"
import { CircleSlash, Compass, UserRound } from "lucide-react"
import { FONT_SANS, PALETTE } from "@/app/chronicle/lib/theme"

export function ExplorerShell({ children }: { children: ReactNode }) {
  return (
    <div style={{ background: PALETTE.bg, color: PALETTE.text, fontFamily: FONT_SANS, minHeight: "100vh" }}>
      {/* The ground under the page too, so a scroll past either end shows the dark, not white. */}
      <style>{`html, body { background: ${PALETTE.bg}; }`}</style>
      <div style={{ margin: "0 auto", maxWidth: 760, padding: "16px 14px 64px" }}>
        <header style={{ alignItems: "center", display: "flex", gap: 8, justifyContent: "space-between", marginBottom: 16 }}>
          <Link href="/explorer" className="miadi-press" style={{ alignItems: "center", color: PALETTE.text, display: "inline-flex", fontWeight: 700, gap: 8, minHeight: 34, textDecoration: "none" }}>
            <Compass aria-hidden size={17} strokeWidth={1.9} style={{ color: PALETTE.accent, flex: "0 0 auto" }} />
            Explorations
          </Link>
          <Link href="/me" aria-label="Your profile, and signing out" title="Your profile, and signing out" className="miadi-press" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.textDim, display: "inline-flex", height: 34, justifyContent: "center", width: 34 }}>
            <UserRound aria-hidden size={16} strokeWidth={1.9} />
          </Link>
        </header>
        {children}
      </div>
    </div>
  )
}

/** A person signed in without the right to read here. Nothing about the explorations is shown. */
export function NotOpen({ name }: { name: string }) {
  return (
    <ExplorerShell>
      <h1 style={{ alignItems: "center", display: "flex", fontSize: 20, fontWeight: 700, gap: 8, margin: "24px 0 8px" }}>
        <CircleSlash aria-hidden size={20} strokeWidth={1.9} style={{ color: "var(--mw-south-ink, #ff7b72)", flex: "0 0 auto" }} />
        This place is not open to you yet
      </h1>
      <p style={{ color: PALETTE.textDim, fontSize: 15, lineHeight: 1.6 }}>You are signed in as {name}, and the explorations are not open to this person.</p>
      <Link href="/me" className="miadi-press" style={{ alignItems: "center", border: `1px solid ${PALETTE.border}`, borderRadius: 8, color: PALETTE.text, display: "inline-flex", fontSize: 14, gap: 6, marginTop: 8, minHeight: 40, padding: "6px 12px", textDecoration: "none" }}>
        <UserRound aria-hidden size={16} strokeWidth={1.9} style={{ flex: "0 0 auto" }} />
        Sign in, or sign out
      </Link>
    </ExplorerShell>
  )
}
