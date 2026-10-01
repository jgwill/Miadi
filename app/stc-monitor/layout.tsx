import { AccessDoor } from "@/components/community/access-door"

export const dynamic = "force-dynamic"

/** The STC monitor is for the people who run this host. Admins only (jgwill/Miadi#712). */
export default function StcMonitorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="The STC monitor is for the people who run this host.">
      {children}
    </AccessDoor>
  )
}
