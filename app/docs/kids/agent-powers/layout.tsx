import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Agent Powers") }

export default function DocsKidsAgentPowersLayout({ children }: { children: React.ReactNode }) {
  return children
}
