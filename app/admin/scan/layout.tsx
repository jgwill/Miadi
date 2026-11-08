import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Key Scanner") }

export default function AdminScanLayout({ children }: { children: React.ReactNode }) {
  return children
}
