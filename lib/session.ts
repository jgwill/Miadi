/**
 * Who is signed in, for server components and server actions.
 *
 * Route handlers read the request (`lib/identity.ts`, `lib/api-access.ts`); a
 * page or an action has no request object, only `cookies()`. This reads the
 * identity cookie that signing in at /me sets and answers the same question.
 */

import { cookies, headers } from "next/headers";
import { isTrustedTailnetRequest } from "@/lib/api-gate";
import { tierOfRole, type ApiTier } from "@/lib/api-access";
import { IDENTITY_COOKIE, identityFromToken, type Identity } from "@/lib/identity";

/** The person (or shared token) signed in on this browser, or null. */
export async function currentIdentity(): Promise<Identity | null> {
  let token: string | undefined;
  try {
    token = (await cookies()).get(IDENTITY_COOKIE)?.value?.trim();
  } catch {
    return null;
  }
  if (!token) return null;
  return identityFromToken(token).catch(() => null);
}

/** What the signed-in identity reaches: the shared tokens by their tier, a person by role. */
export async function currentTier(identity: Identity | null): Promise<ApiTier | null> {
  if (!identity) return null;
  if (identity.system) return identity.system === "writer" ? "write" : "read";
  return tierOfRole(identity.person.role);
}

/** True when the signed-in identity may write: an admin, or someone signed in with the writer token. */
export async function currentMayWrite(): Promise<boolean> {
  return (await currentTier(await currentIdentity())) === "write";
}

/**
 * True on the trusted tailnet service with an allowlisted login, the same
 * trust `requireApiAccess` gives reads (lib/api-gate.ts). The pages behind a
 * door only read; their writes still ask for a writer credential.
 */
export async function trustedTailnetReader(): Promise<boolean> {
  try {
    const incoming = await headers();
    const host = incoming.get("host") ?? "localhost";
    return isTrustedTailnetRequest(new Request(`https://${host}/`, { headers: new Headers(incoming) }));
  } catch {
    return false;
  }
}
