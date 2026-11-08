import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("STC Config") }

export const dynamic = "force-dynamic"

/** The STC workspace configuration is for the people who run this host. Admins only (jgwill/Miadi#712). */
export default function StcConfigLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="The STC workspace configuration is for the people who run this host.">
      {children}
    </AccessDoor>
  )
}
