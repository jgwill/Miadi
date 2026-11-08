import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("iOS Terminal") }

export default function DocsMiadiAgentTerminalIosLayout({ children }: { children: React.ReactNode }) {
  return children
}
