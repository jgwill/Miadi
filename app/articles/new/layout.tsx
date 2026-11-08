import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("New Article") }

export const dynamic = "force-dynamic"

/** Saving an article takes the write tier, so the form is offered to the people who may save it (jgwill/Miadi#712). */
export default function NewArticleLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="Writing an article is for the people who may publish one.">
      {children}
    </AccessDoor>
  )
}
