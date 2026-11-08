import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Story Bridge") }

export default function DocsKidsNarrativeBridgeInteractiveLayout({ children }: { children: React.ReactNode }) {
  return children
}
