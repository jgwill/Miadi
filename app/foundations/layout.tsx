import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Foundations — Miadi",
  description: "The academic grounding the Miadi chronicle stands on. Every packet has an address, miadi-foundation:<slug>.",
}

export default function FoundationsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
