import type { Metadata } from "next"
import { AccessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("Token Usage"),
}

export default function TokenUsageLayout({ children }: { children: React.ReactNode }) {
  return <AccessDoor need="signed-in" register={false} what="Token usage shows what the agent sessions spent.">{children}</AccessDoor>
}
