import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("OpenAI") }

export default function AdminOpenaiModelsLayout({ children }: { children: React.ReactNode }) {
  return children
}
