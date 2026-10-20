import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Edit") }

export default function ELayout({ children }: { children: React.ReactNode }) {
  return children
}
