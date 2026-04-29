import "./workbench.css"
import { PdeWorkbench } from "@/components/pde-workbench/pde-workbench"

export const metadata = {
  title: "PDE Workbench — Miadi",
  description: "Interactive prompt-decomposition workbench for PDE sessions",
}

/**
 * /pde/workbench — full-viewport PDE workbench
 * The component uses position:fixed so it overlays the parent layout.
 */
export default function PdeWorkbenchPage() {
  return <PdeWorkbench />
}
