import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Kids Docs") }

export default function DocsKidsLayout({ children }: { children: React.ReactNode }) {
  return children
}
