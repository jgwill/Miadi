import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Repositories") }

export default function RepositoriesLayout({ children }: { children: React.ReactNode }) {
  return children
}
