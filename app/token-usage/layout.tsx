import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Token Usage"),
}

export default function TokenUsageLayout({ children }: { children: React.ReactNode }) {
  return children
}
