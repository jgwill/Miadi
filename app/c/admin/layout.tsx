import { ErrorNote, SignInPrompt } from "@/components/community/page-shell"
import { currentIdentity, currentTier } from "@/lib/session"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Agent Config") }

export const dynamic = "force-dynamic"

/** The persona, capability and mode editor writes this host's configuration: admins only. */
export default async function ClusterAdminLayout({ children }: { children: React.ReactNode }) {
  const who = await currentIdentity()
  if (!who) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-4">
        <SignInPrompt what="The configuration editor is for admins." register={false} />
      </main>
    )
  }
  if ((await currentTier(who)) !== "write") {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-4">
        <ErrorNote message={`The configuration editor is for admins; ${who.person.name} is signed in as ${who.person.role}.`} />
      </main>
    )
  }
  return <>{children}</>
}
