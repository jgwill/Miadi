import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Perspectives") }

export default function DocsKidsThreePerspectivesLayout({ children }: { children: React.ReactNode }) {
  return children
}
