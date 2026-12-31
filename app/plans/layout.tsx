import type { Metadata } from "next"
import { AccessDoor } from "@/components/community/access-door"
// Imported where the door renders: a sheet only the withheld page imports is preloaded and never used.
import "@/components/markdown/markdown-document.module.css"
// The list and the room are drawn from @miadi/plan-ui (rispecs/plan-room/03).
import "@miadi/plan-ui/styles.css"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Plans") }

export default function PlansLayout({ children }: { children: React.ReactNode }) {
  return <AccessDoor need="admin" what="Plans shows what an agent proposes to do, and answers it.">{children}</AccessDoor>
}
