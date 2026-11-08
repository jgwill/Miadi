import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Live Monitor") }

export default function DocsKidsStoryLiveMonitorLayout({ children }: { children: React.ReactNode }) {
  return children
}
