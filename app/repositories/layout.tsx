import type { Metadata } from "next"
import { AccessDoor } from "@/components/community/access-door"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Repositories") }

export default function RepositoriesLayout({ children }: { children: React.ReactNode }) {
  return <AccessDoor need="signed-in" register={false} what="Repositories shows where each repository lives and the sessions that worked in it.">{children}</AccessDoor>
}
