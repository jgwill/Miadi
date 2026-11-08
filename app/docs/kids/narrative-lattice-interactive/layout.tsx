import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Lattice Play") }

export default function DocsKidsNarrativeLatticeInteractiveLayout({ children }: { children: React.ReactNode }) {
  return children
}
