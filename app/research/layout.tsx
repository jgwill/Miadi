import type { Metadata } from "next"
import { AccessDoor } from "@/components/community/access-door"
// Imported where the door renders: a sheet only the withheld page imports is preloaded and never used.
import "@/components/markdown/markdown-document.module.css"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("My Research") }

export default function ResearchLayout({ children }: { children: React.ReactNode }) {
  return <AccessDoor need="signed-in" what="My Research belongs to a person on the wheel.">{children}</AccessDoor>
}
