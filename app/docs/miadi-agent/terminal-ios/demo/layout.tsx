import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("xterm Demo") }

export default function DocsMiadiAgentTerminalIosDemoLayout({ children }: { children: React.ReactNode }) {
  return children
}
