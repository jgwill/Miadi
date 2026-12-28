import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Feature") }

export default function FeaturesLayout({ children }: { children: React.ReactNode }) {
  return children
}
