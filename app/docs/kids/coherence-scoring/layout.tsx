import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Coherence") }

export default function DocsKidsCoherenceScoringLayout({ children }: { children: React.ReactNode }) {
  return children
}
