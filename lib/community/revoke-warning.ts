/**
 * What a person reads before they revoke one of their tokens on /me. The token this browser is signed in with looks
 * like the others in the list, and without API access nobody can issue another one: the last one is then the only way in.
 */
export function revokeWarning(id: string, tokens: readonly { id: string; revoked_at?: string }[], { inUse, canIssue }: { inUse?: string; canIssue: boolean }): string {
  const here = id === inUse ? " This browser is signed in with it, so you will be signed out here." : "";
  const last = !tokens.some((token) => token.id !== id && !token.revoked_at);
  const back = !last ? "" : canIssue ? " It is your last token: issue another one first, or an admin has to give you one." : " It is your last token, and only an admin can give you another one.";
  return `Devices and sites using this token will lose access.${here}${back}`;
}
