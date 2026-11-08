import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Ava") }

export default function AvaLayout({ children }: { children: React.ReactNode }) {
  return children
}
