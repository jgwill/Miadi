import { ArrowUpRight, Lock } from "lucide-react"
import { SignInPrompt } from "@/components/community/page-shell"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { tierOfIdentity } from "@/lib/api-access"
import { currentIdentity } from "@/lib/session"

/**
 * Who reads reviews in the factory: a person signed in at /me with the read tier, as GET /api/reviews asks. Anyone
 * else gets this door, and for one review the way to its public page on the review service, which stays theirs to
 * read. Null when the person may see the page. jgwill/Miadi#961.
 */
export async function reviewsDoor(publicPage: { href: string; label: string }): Promise<React.ReactElement | null> {
  const who = await currentIdentity()
  const person = who && !who.system ? who : null
  const tier = person ? await tierOfIdentity(person) : null
  if (tier) return null
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center gap-3 p-4">
      {person ? (
        <Alert role="status">
          <Lock size={16} strokeWidth={1.9} aria-hidden="true" />
          <AlertTitle>For people with the read tier</AlertTitle>
          <AlertDescription>
            Reading and managing reviews in the factory needs the read tier. {person.person.name} is signed in as {person.person.role}.
          </AlertDescription>
        </Alert>
      ) : (
        <SignInPrompt what="Reading and managing reviews in the factory needs your own sign-in, with the read tier." register={false} />
      )}
      <a href={publicPage.href} target="_blank" rel="noreferrer" className="miadi-press inline-flex min-h-[40px] items-center justify-center gap-2 self-stretch rounded-md border border-[hsl(var(--border))] px-3 text-sm text-[hsl(var(--foreground))] no-underline">
        {publicPage.label}
        <ArrowUpRight size={15} strokeWidth={1.9} aria-hidden />
      </a>
    </main>
  )
}
