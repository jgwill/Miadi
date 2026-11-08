import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Foundations"),
  description: "The academic grounding the Miadi chronicle stands on. Every packet has an address, miadi-foundation:<slug>.",
}

export default function FoundationsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
