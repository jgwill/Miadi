import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("View") }

export default function VLayout({ children }: { children: React.ReactNode }) {
  return children
}
