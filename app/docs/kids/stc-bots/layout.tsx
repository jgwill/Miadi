import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("STC Bots") }

export default function DocsKidsStcBotsLayout({ children }: { children: React.ReactNode }) {
  return children
}
