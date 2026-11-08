import { SignInPrompt } from "@/components/community/page-shell"
import { currentIdentity } from "@/lib/session"
import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Memory") }

export const dynamic = "force-dynamic"

/**
 * The key cluster browser shows this host's Redis keys: it is for people signed
 * in on this site, never for an anonymous visitor on the public front.
 * `[term]/page.tsx` checks again before it reads a key, because a layout alone
 * does not keep its page from rendering.
 */
export default async function ClusterLayout({ children }: { children: React.ReactNode }) {
  if (!(await currentIdentity())) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-4">
        <SignInPrompt what="The key cluster browser is for people signed in on this site." />
      </main>
    )
  }
  return <>{children}</>
}
