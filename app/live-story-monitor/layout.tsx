import { AccessDoor } from "@/components/community/access-door"

export const dynamic = "force-dynamic"

/** The live story monitor narrates this host's development work for the people who run it. Admins only (jgwill/Miadi#712). */
export default function LiveStoryMonitorLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="The live story monitor narrates this host's development work for the people who run it.">
      {children}
    </AccessDoor>
  )
}
