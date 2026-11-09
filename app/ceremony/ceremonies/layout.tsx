import { AccessDoor } from "@/components/community/access-door"
// Imported where the door renders: a sheet only the withheld page imports is preloaded and never used.
import "@/components/ceremony/ceremony-list.module.css"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Ceremonies") }

export const dynamic = "force-dynamic"

/**
 * The ceremony log reads each person's own ceremonies; a visitor got an empty
 * list and a form that failed, as if there were none (jgwill/Miadi#712).
 */
export default function CeremoniesLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="signed-in" what="The ceremony log shows the ceremonies you hold a seat in.">
      {children}
    </AccessDoor>
  )
}
