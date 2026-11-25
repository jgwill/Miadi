import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Your agents") }

export default function MyAgentsLayout({ children }: { children: React.ReactNode }) {
  return children
}
