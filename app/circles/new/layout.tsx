import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("New Circle") }

export default function CirclesNewLayout({ children }: { children: React.ReactNode }) {
  return children
}
