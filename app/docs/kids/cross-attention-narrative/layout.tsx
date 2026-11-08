import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Cross-Attn") }

export default function DocsKidsCrossAttentionNarrativeLayout({ children }: { children: React.ReactNode }) {
  return children
}
