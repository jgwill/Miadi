import type { ReactNode } from "react"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

// A draft shown to one person: no search engine reads it, and no menu links here (jgwill/Miadi#1026).
export const metadata: Metadata = { title: pageTitle("Terms draft"), robots: { index: false, follow: false } }

export default function TermsLayout({ children }: { children: ReactNode }) {
  return children
}
