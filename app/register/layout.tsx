import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Register") }

export default function RegisterLayout({ children }: { children: React.ReactNode }) {
  return children
}
