import "./workbench.css"
import { PdeWorkbench } from "@/components/pde-workbench/pde-workbench"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Workbench"),
  description: "Interactive prompt-decomposition workbench for PDE sessions",
}

/**
 * /pde/workbench — full-viewport PDE workbench.
 *
 * The component uses position:fixed, and site-chrome treats this path as a
 * destination (the same posture as /tide and /v), so no navbar renders behind
 * it. Type and colour come from the app shell — Inter plus the globals.css
 * tokens — rather than workbench-private webfonts; see workbench.css.
 */
export default function PdeWorkbenchPage() {
  return <PdeWorkbench />
}
