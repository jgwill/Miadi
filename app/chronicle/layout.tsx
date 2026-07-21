import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Chronicle — Miadi",
  description:
    "The Miadi Chronicle — the living lineage of episodes, entered three ways: lineage web, directional almanac, and operator console.",
}

export default function ChronicleLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
