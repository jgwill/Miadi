import { Newsreader, JetBrains_Mono } from "next/font/google"
import "./workbench.css"
import { PdeWorkbench } from "@/components/pde-workbench/pde-workbench"

// Load workbench-specific fonts via next/font (replaces CSS @import).
// Inter is already loaded globally in app/layout.tsx.
const newsreader = Newsreader({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--wb-nf-serif",
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  display: "swap",
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--wb-nf-mono",
})

export const metadata = {
  title: "PDE Workbench — Miadi",
  description: "Interactive prompt-decomposition workbench for PDE sessions",
}

/**
 * /pde/workbench — full-viewport PDE workbench
 * The component uses position:fixed so it overlays the parent layout.
 * The wrapping div applies next/font CSS variables inherited by .wb-root.
 */
export default function PdeWorkbenchPage() {
  return (
    <div className={`${newsreader.variable} ${jetbrainsMono.variable}`}>
      <PdeWorkbench />
    </div>
  )
}
