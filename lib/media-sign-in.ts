/**
 * The media host has its own sign-in, made from Miadi's (packages/media-door, jgwill/Miadi#1218). Signing out of
 * Miadi ends it too: the door is told which credential signs out, on this host, and forgets every sign-in made from it.
 */

import { cookieToken } from "@/lib/identity";

/** The credential this browser is signed in with. A cookie nobody can read signs nobody in. */
function signedInWith(request: Request): string | null {
  try {
    return cookieToken(request);
  } catch {
    return null;
  }
}

/**
 * Ends the media sign-ins made from the credential this browser leaves: at a sign-out, or at a sign-in or a
 * registration that puts `next` in its place. It never throws and waits two seconds at most, so a door that does not
 * answer keeps nobody signed in to Miadi. Call it last: until the answer leaves, the browser still has its cookie.
 */
export async function endMediaSignIn(request: Request, next?: string): Promise<void> {
  const door = (process.env.MIADI_MEDIA_DOOR_INTERNAL_URL ?? "http://127.0.0.1:3371").replace(/\/+$/, "");
  if (!door) return;
  try {
    const token = signedInWith(request);
    if (!token || token === next) return;
    const answer = await fetch(`${door}/auth/signout`, { method: "POST", headers: { authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(2_000) });
    if (!answer.ok) console.error(`[media-sign-in] the media door answered ${answer.status} to a sign-out. Its sign-in may last until its own end.`);
  } catch (error) {
    console.error(`[media-sign-in] the media door did not take a sign-out (${error instanceof Error ? error.name : "error"}). Its sign-in may last until its own end.`);
  }
}
