import type React from "react"
import { DocsSectionNav } from "@/components/docs/docs-section-nav"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Docs") }

export default function DocsLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <div className="bg-gray-50 dark:bg-gray-900 min-h-screen">
      <DocsSectionNav />
      {children}
    </div>
  )
}
