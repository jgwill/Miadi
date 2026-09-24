import type { ReactNode } from "react"
import { TideAnnotateConfigProvider } from "@/components/tide/annotate-config"
import { readTideAnnotateGraceMs, TIDE_ANNOTATE_GRACE_ENV } from "@/lib/tide-annotate-config"

// Read the environment per request, so a restart (not a rebuild) changes it.
export const dynamic = "force-dynamic"

export default function TideLayout({ children }: { children: ReactNode }) {
  const graceMs = readTideAnnotateGraceMs(process.env[TIDE_ANNOTATE_GRACE_ENV])
  return <TideAnnotateConfigProvider graceMs={graceMs}>{children}</TideAnnotateConfigProvider>
}
