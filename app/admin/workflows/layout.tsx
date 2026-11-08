import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Workflows") }

export default function AdminWorkflowsLayout({ children }: { children: React.ReactNode }) {
  return children
}
