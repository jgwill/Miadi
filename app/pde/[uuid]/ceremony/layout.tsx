import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("PDE Ceremony") }

export default function PdeUuidCeremonyLayout({ children }: { children: React.ReactNode }) {
  return children
}
