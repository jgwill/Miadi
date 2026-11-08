import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Repository") }

export default function RepositoriesOwnerNameLayout({ children }: { children: React.ReactNode }) {
  return children
}
