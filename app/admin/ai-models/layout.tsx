import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("AI Models") }

export default function AdminAiModelsLayout({ children }: { children: React.ReactNode }) {
  return children
}
