/**
 * The media host has its own sign-in, made from Miadi's (packages/media-door, jgwill/Miadi#1218). Signing out of
 * Miadi ends it too: the door is told which credential signs out, on this host, and forgets every sign-in made from it.
 */

import { cookieToken } from "@/lib/identity";

/** Never throws and waits two seconds at most: a door that does not answer keeps nobody signed in to Miadi. */
export async function endMediaSignIn(request: Request): Promise<void> {
  const door = (process.env.MIADI_MEDIA_DOOR_INTERNAL_URL ?? "http://127.0.0.1:3371").replace(/\/+$/, "");
  if (!door) return;
  try {
    const token = cookieToken(request);
    if (!token) return;
    const answer = await fetch(`${door}/auth/signout`, { method: "POST", headers: { authorization: `Bearer ${token}` }, redirect: "error", signal: AbortSignal.timeout(2_000) });
    if (!answer.ok) console.error(`[media-sign-in] the media door answered ${answer.status} to a sign-out. Its sign-in may last until its own end.`);
  } catch (error) {
    console.error(`[media-sign-in] the media door did not take a sign-out (${error instanceof Error ? error.name : "error"}). Its sign-in may last until its own end.`);
  }
}
