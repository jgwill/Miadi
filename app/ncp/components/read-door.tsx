import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { SignInPrompt } from "@/components/community/page-shell"
import { currentIdentity } from "@/lib/session"
import { CredentialPanel } from "./credential-panel"

/**
 * What a browser that may not read the store sees instead of the stories.
 *
 * The studio rendered every project to anyone, without asking `canRead()`, while
 * its own REST read required the reader tier (jgwill/Miadi#712). The way in is
 * either door the studio already knows: sign in at /me, or enable this browser
 * with a token.
 */
export async function NcpReadDoor() {
  const who = await currentIdentity()
  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      <div className="mx-auto flex max-w-md flex-col justify-center gap-4 px-4 py-16">
        {who ? (
          <Alert role="status">
            <AlertTitle>The studio's store is not open to your role</AlertTitle>
            <AlertDescription>
              {who.person.name} is signed in as {who.person.role}. An admin can give {who.person.name} "Read the story
              studio" in /admin → People → Additional permissions, or you can enable this browser with a token below.
            </AlertDescription>
          </Alert>
        ) : (
          <SignInPrompt what="The story projects are for the people who may read the studio's store." />
        )}
        <CredentialPanel tier={null} startOpen />
      </div>
    </main>
  )
}
