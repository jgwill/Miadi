import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("STC Monitor") }

export const dynamic = "force-dynamic"

/** The STC monitor is for the people who run this host. Admins only (jgwill/Miadi#712). */
export default function StcMonitorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="The STC monitor is for the people who run this host.">
      {children}
    </AccessDoor>
  )
}
