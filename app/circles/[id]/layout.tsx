import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Circle") }

export default function CirclesIdLayout({ children }: { children: React.ReactNode }) {
  return children
}
