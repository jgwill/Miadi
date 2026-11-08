import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Playground") }

export default function DocsKidsAgentPlaygroundLayout({ children }: { children: React.ReactNode }) {
  return children
}
