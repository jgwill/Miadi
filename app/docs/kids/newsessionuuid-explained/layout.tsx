import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Session UUID") }

export default function DocsKidsNewsessionuuidExplainedLayout({ children }: { children: React.ReactNode }) {
  return children
}
