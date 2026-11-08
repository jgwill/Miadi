import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Search Center") }

export default function SearchLayout({ children }: { children: React.ReactNode }) {
  return children
}
