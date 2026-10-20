import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Ceremony") }

export default function CeremonyLayout({ children }: { children: React.ReactNode }) {
  return children
}
