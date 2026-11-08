import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("STC Steering") }

export const dynamic = "force-dynamic"

/** STC steering sends text into a live agent session; it is for the people who run this host. Admins only (jgwill/Miadi#712). */
export default function StcSteeringLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="STC steering sends text into a live agent session; it is for the people who run this host.">
      {children}
    </AccessDoor>
  )
}
