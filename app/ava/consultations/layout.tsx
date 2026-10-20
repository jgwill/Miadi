import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Consultation") }

export const dynamic = "force-dynamic"

/** Ava's consultation records are for the people who run this host. Admins only (jgwill/Miadi#712). */
export default function AvaConsultationsLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="Ava's consultation records are for the people who run this host.">
      {children}
    </AccessDoor>
  )
}
