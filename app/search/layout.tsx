import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Search") }

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children
}
