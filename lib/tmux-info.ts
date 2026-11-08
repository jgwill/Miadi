/**
 * What the Miadi doors say about a `miadi-tmux:` address (jgwill/Miadi#968).
 *
 * `tmuxInfoOf` costs no tmux call. For a visitor it is the address read back,
 * so it tells them nothing the text did not already say, and the door asks
 * them to sign in. For a person signed in, `exists` says whether this front's
 * cockpit shows that account on that host, so a session it cannot open is a
 * chip with no link (critic U1). Whether the session is alive is the cockpit's
 * answer.
 */

import { hostname, userInfo } from "node:os"
import type { ArtefactInfo } from "@miadi/reference-ui"
import { tmuxCockpitRoute, tmuxHostMatches, type ParsedTmuxUri } from "@/app/chronicle/lib/dsl"
import { signInHref } from "@/lib/community/return-path"

export function tmuxInfoOf(parsed: ParsedTmuxUri, options: { signedIn?: boolean } = {}): ArtefactInfo {
  return { kind: "tmux", id: parsed.id, exists: options.signedIn ? cockpitShowsTmux(parsed) : true, title: parsed.session }
}

/** The cockpit shows the tmux server of the account this service runs as, on this host. */
export function cockpitShowsTmux(
  parts: Pick<ParsedTmuxUri, "account" | "host">,
  here: { account: string; host: string } = { account: userInfo().username, host: hostname() },
): boolean {
  return parts.account === here.account && tmuxHostMatches(parts.host, here.host)
}

export type TmuxDoorAnswer = { location: string } | { elsewhere: string }

/**
 * Where the open door sends one address. Sign-in comes first for every address,
 * so a visitor's guess learns nothing about this host's name or account. The
 * cockpit keeps its own door for who may steer a pane.
 */
export function tmuxDoorAnswer(
  parsed: ParsedTmuxUri,
  uri: string,
  signedIn: boolean,
  here?: { account: string; host: string },
): TmuxDoorAnswer {
  if (!signedIn) return { location: signInHref(`/api/chronicle/open?uri=${encodeURIComponent(uri)}`) }
  if (!cockpitShowsTmux(parsed, here)) {
    return { elsewhere: `${parsed.canonical} is a tmux session of account ${parsed.account} on ${parsed.host}. The cockpit on this front does not show it: open it as ${parsed.account} on ${parsed.host}.` }
  }
  return { location: tmuxCockpitRoute(parsed) }
}
