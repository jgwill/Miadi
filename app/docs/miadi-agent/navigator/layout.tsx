import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Navigator") }

export default function DocsMiadiAgentNavigatorLayout({ children }: { children: React.ReactNode }) {
  return children
}
