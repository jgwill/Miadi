import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Missions") }

export default function MissionsLayout({ children }: { children: React.ReactNode }) {
  return children
}
