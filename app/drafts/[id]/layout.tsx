import type { ReactNode } from "react"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("A draft shown to you"), robots: { index: false, follow: false } }

export default function DraftReaderLayout({ children }: { children: ReactNode }) {
  return children
}
