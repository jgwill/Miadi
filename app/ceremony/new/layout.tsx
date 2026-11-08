import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("New Ceremony") }

export default function CeremonyNewLayout({ children }: { children: React.ReactNode }) {
  return children
}
