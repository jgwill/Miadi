import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("My Research") }

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return children
}
