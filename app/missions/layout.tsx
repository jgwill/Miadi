import type { Metadata } from "next"
import { AccessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Missions") }

export default function MissionsLayout({ children }: { children: React.ReactNode }) {
  return <AccessDoor need="signed-in" register={false} what="Missions shows what the agents on this host are working on.">{children}</AccessDoor>
}
