import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"
// The one sheet the review page's text imports, loaded with the section.
import "@/components/markdown/markdown-document.module.css"

export const metadata: Metadata = { title: pageTitle("Reviews") }

export default function ReviewsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>
}
