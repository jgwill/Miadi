/**
 * The GitHub identity the connector opens inquiry-shelf issues as, checked when
 * the connector starts and again after an issue fails (jgwill/Miadi#1260).
 *
 * gh takes its credential from MIADI_INQUIRY_GITHUB_TOKEN when the host sets it
 * (~/.config/miadi/connector.env), else from its own store. That store is the
 * system keyring on gaia, which a service cannot read while it is locked: after
 * a reboot, until someone signs in on the screen, gh sends no token and GitHub
 * answers HTTP 401. The check names where the credential comes from and the
 * account it answers as, never the credential.
 */

import { shelfGithubIdentity, type ShelfGithubIdentity } from "@miadi/inquiry-weave";

let last: ShelfGithubIdentity | undefined;

/** Read who gh is for the shelf now; nothing is written. */
export async function checkShelfIdentity(repo: string | undefined, env: NodeJS.ProcessEnv = process.env): Promise<ShelfGithubIdentity | undefined> {
  if (!repo) return undefined;
  last = await shelfGithubIdentity({ repo, env });
  return last;
}

/** The last check, if one ran. */
export function shelfIdentity(): ShelfGithubIdentity | undefined {
  return last;
}

/** One line for the service's journal. */
export function shelfIdentityLine(i: ShelfGithubIdentity): string {
  const who = i.login ? `${i.login} via ${i.credential}` : `no account via ${i.credential}`;
  return `${i.state}: ${who} on ${i.repo}${i.state === "ok" ? "" : ` (${i.observed})`}`;
}
