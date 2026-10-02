import { headers } from "next/headers"
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { SignInPrompt } from "@/components/community/page-shell"
import { isTrustedTailnetRequest } from "@/lib/api-gate"
import { may } from "@/lib/identity"
import { currentIdentity, currentTier } from "@/lib/session"

/**
 * Who a page is for, decided on the server before the page loads anything.
 *
 * WHY THIS EXISTS. `middleware.ts` gates nothing, so a page was public unless
 * it checked for itself, and most operator pages did not: a visitor reached
 * /tide, /stc-steering, /pde or /admin/* and got a locked shell, raw 401 text
 * or a false "nothing configured yet" (jgwill/Miadi#712). The routes behind
 * them refused correctly; the page said nothing true about why.
 *
 *   signed-in   anyone signed in at /me
 *   admin       a role that writes (`*`), or the writer token signed in
 *   permission  an admin, or a person holding that permission
 *
 * A layout that withholds `children` keeps a client page from running, but a
 * server page that reads data renders anyway, so such a page calls
 * `accessDoor()` itself before it reads.
 */
export type PageNeed = "signed-in" | "admin" | { permission: string }

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-[60vh] max-w-md flex-col justify-center p-4">{children}</main>
}

function NotForYou({ title, message }: { title: string; message: string }) {
  return (
    <Alert role="status">
      <AlertTitle>{title}</AlertTitle>
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  )
}

/**
 * True on the trusted tailnet service with an allowlisted login, the same
 * trust `requireApiAccess` gives reads (lib/api-gate.ts). The pages behind the
 * door only read; their writes still ask for a writer credential.
 */
async function trustedTailnetReader(): Promise<boolean> {
  try {
    const incoming = await headers()
    const host = incoming.get("host") ?? "localhost"
    return isTrustedTailnetRequest(new Request(`https://${host}/`, { headers: new Headers(incoming) }))
  } catch {
    return false
  }
}

/** Null when the signed-in person may see the page, otherwise the door to render instead. */
export async function accessDoor(need: PageNeed, what: string): Promise<React.ReactElement | null> {
  // The phone on the tailnet opened /voice and /tide through the API's tailnet
  // trust while the page asked it to sign in (jgwill/Miadi#712, review 2).
  if (await trustedTailnetReader()) return null
  const who = await currentIdentity()
  if (!who) {
    return (
      <Centered>
        <SignInPrompt what={what} />
      </Centered>
    )
  }
  if (need === "signed-in") return null

  const admin = (await currentTier(who)) === "write"
  if (admin) return null
  if (typeof need === "object" && (await may(who, need.permission).catch(() => false))) return null

  const name = who.person?.name ?? "This identity"
  const role = who.person?.role ?? "reader"
  const reach = typeof need === "object" ? `admins and people holding ${need.permission}` : "admins"
  return (
    <Centered>
      <NotForYou title={`For ${reach}`} message={`${what} ${name} is signed in as ${role}.`} />
    </Centered>
  )
}

/** The layout form: renders the door, or the page when the person may see it. */
export async function AccessDoor({ need, what, children }: { need: PageNeed; what: string; children: React.ReactNode }) {
  const door = await accessDoor(need, what)
  return door ?? <>{children}</>
}
