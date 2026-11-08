import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Storyweaver") }

export default function DocsMiadiAgentStoryweaverLayout({ children }: { children: React.ReactNode }) {
  return children
}
