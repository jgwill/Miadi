import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

/** The same tab for every page here, so a title never says what a page itself would not (jgwill/Miadi#1264, V3). */
export const metadata: Metadata = {
  title: pageTitle("Universes"),
  description: "The universes that meet in this factory, each with its own series, readers and owner.",
}

export default function UniversesLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
