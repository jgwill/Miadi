import { AccessDoor } from "@/components/community/access-door"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("tmux Attach") }

export const dynamic = "force-dynamic"

/** A shell-attach console, not documentation: admins only (jgwill/Miadi#712). */
export default function TmuxAttachLayout({ children }: { children: React.ReactNode }) {
  return (
    <AccessDoor need="admin" what="The tmux attach console opens shells on this host.">
      {children}
    </AccessDoor>
  )
}
