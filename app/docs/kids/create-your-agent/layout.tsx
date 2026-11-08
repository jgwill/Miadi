import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Create Agent") }

export default function DocsKidsCreateYourAgentLayout({ children }: { children: React.ReactNode }) {
  return children
}
