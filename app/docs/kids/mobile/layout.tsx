import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Mobile") }

export default function DocsKidsMobileLayout({ children }: { children: React.ReactNode }) {
  return children
}
