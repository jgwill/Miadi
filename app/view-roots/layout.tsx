import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("View Roots") }

export const dynamic = "force-dynamic"

/** The view roots decide what /v may show; they are for the people who run this host. Admins only (jgwill/Miadi#712). */
export default function ViewRootsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="The view roots decide what /v may show; they are for the people who run this host.">
      {children}
    </AccessDoor>
  )
}
