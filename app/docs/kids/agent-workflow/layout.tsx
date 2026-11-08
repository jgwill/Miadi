import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Agent Flows") }

export default function DocsKidsAgentWorkflowLayout({ children }: { children: React.ReactNode }) {
  return children
}
