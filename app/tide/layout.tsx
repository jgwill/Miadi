import type { ReactNode } from "react"
// Imported where the door renders: a sheet only the withheld page imports is preloaded and never used.
import "@miadi/annotate-ui/styles.css"
import { AccessDoor } from "@/components/community/access-door"
import { TideAnnotateConfigProvider } from "@/components/tide/annotate-config"
import { readTideAnnotateGraceMs, TIDE_ANNOTATE_GRACE_ENV } from "@/lib/tide-annotate-config"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"
import { RotateCw, TriangleAlert } from "lucide-react"

export const metadata: Metadata = { title: pageTitle("Tide") }

// Read the environment per request, so a restart (not a rebuild) changes it.
export const dynamic = "force-dynamic"

export default function TideLayout({ children }: { children: ReactNode }) {
  const graceMs = readTideAnnotateGraceMs(process.env[TIDE_ANNOTATE_GRACE_ENV])
  // The cockpit steers live agent panes: admins only (jgwill/Miadi#712).
  return (
    <AccessDoor need="admin" what="The tide cockpit is for the people who run this host.">
      <TideAnnotateConfigProvider graceMs={graceMs}>{children}</TideAnnotateConfigProvider>
      <BootFault />
    </AccessDoor>
  )
}

/**
 * Said by the server, shown by CSS alone: when the cockpit's script has not started 15 s
 * after the page arrived, its tabs and refresh button do nothing and its lists stay empty,
 * and nothing in the page could say why (2026-11-14, jgwill/Miadi#1031). The page sets
 * `data-tide-ready` on <html> when its script runs, which hides this for good.
 */
function BootFault() {
  return (
    <>
      <style>{`
.tide-boot-fault { position: fixed; left: 12px; right: 12px; bottom: 12px; z-index: 80; max-width: 720px; margin: 0 auto; display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border: 1px solid #5a1a1a; border-radius: 10px; background: #221515; color: #f0d8d4; font-size: 13px; line-height: 1.55; visibility: hidden; animation: tide-boot-fault 0s linear 15s forwards; }
.tide-boot-fault a { color: #d4a843; }
.tide-boot-fault__reload { flex: 0 0 auto; display: inline-flex; align-items: center; justify-content: center; width: 34px; height: 34px; border: 1px solid #404040; border-radius: 8px; color: #d0d0d0 !important; }
html[data-tide-ready] .tide-boot-fault { display: none; }
@keyframes tide-boot-fault { to { visibility: visible; } }
`}</style>
      <div className="tide-boot-fault" role="alert">
        <TriangleAlert size={16} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto", marginTop: 2, color: "#ff7b72" }} />
        <span style={{ flex: "1 1 auto", minWidth: 0 }}>
          The cockpit&apos;s script has not started. This page came from the server, but its code did not run, so
          the tabs and the refresh button do nothing and the lists stay empty. If reloading does not bring it back,
          the server is failing: <a href="/api/tide/health">its health read</a> says whether it answers.
        </span>
        {/* A link, because the page's script is the thing that did not run (critic U7). */}
        <a href="/tide" className="tide-boot-fault__reload miadi-press" title="Load the cockpit again" aria-label="Load the cockpit again">
          <RotateCw size={15} strokeWidth={1.9} aria-hidden style={{ flex: "0 0 auto" }} />
        </a>
      </div>
    </>
  )
}
