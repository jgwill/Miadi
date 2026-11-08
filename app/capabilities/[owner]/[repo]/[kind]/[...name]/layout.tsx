import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Capability") }

export default function CapabilityLayout({ children }: { children: React.ReactNode }) {
  return children
}
