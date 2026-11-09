import type { ReactNode } from "react"
// Imported where the door renders: a sheet only the withheld page imports is preloaded and never used.
import "@miadi/annotate-ui/styles.css"
import { AccessDoor } from "@/components/community/access-door"
import { TideAnnotateConfigProvider } from "@/components/tide/annotate-config"
import { readTideAnnotateGraceMs, TIDE_ANNOTATE_GRACE_ENV } from "@/lib/tide-annotate-config"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Tide") }

// Read the environment per request, so a restart (not a rebuild) changes it.
export const dynamic = "force-dynamic"

export default function TideLayout({ children }: { children: ReactNode }) {
  const graceMs = readTideAnnotateGraceMs(process.env[TIDE_ANNOTATE_GRACE_ENV])
  // The cockpit steers live agent panes: admins only (jgwill/Miadi#712).
  return (
    <AccessDoor need="admin" what="The tide cockpit is for the people who run this host.">
      <TideAnnotateConfigProvider graceMs={graceMs}>{children}</TideAnnotateConfigProvider>
    </AccessDoor>
  )
}
