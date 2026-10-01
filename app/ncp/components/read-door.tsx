import { SignInPrompt } from "@/components/community/page-shell"
import { CredentialPanel } from "./credential-panel"

/**
 * What a browser that may not read the store sees instead of the stories.
 *
 * The studio rendered every project to anyone, without asking `canRead()`, while
 * its own REST read required the reader tier (jgwill/Miadi#712). The way in is
 * either door the studio already knows: sign in at /me, or enable this browser
 * with a token.
 */
export function NcpReadDoor() {
  return (
    <main className="min-h-screen bg-slate-950 text-slate-200">
      <div className="mx-auto flex max-w-md flex-col justify-center gap-4 px-4 py-16">
        <SignInPrompt what="The story projects are for the people who may read the studio's store." />
        <CredentialPanel tier={null} startOpen />
      </div>
    </main>
  )
}
