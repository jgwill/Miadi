import "@miadi/profile-ui/styles.css";

import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Me") }

export default function MeLayout({ children }: { children: React.ReactNode }) {
  return children
}
