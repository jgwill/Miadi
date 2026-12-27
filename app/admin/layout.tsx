import "@miadi/admin-ui/styles.css"

import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Admin") }

export const dynamic = "force-dynamic"

/** Every /admin page is for admins; the door is decided here, before any page loads (jgwill/Miadi#712). */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="Administration is for admins.">
      {children}
    </AccessDoor>
  )
}
