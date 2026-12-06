/**
 * What the Miadi doors say about a `miadi-tmux:` address (jgwill/Miadi#968).
 *
 * `tmuxInfoOf` costs no tmux call. For a visitor it is the address read back,
 * so it tells them nothing the text did not already say, and the door asks
 * them to sign in. For a person signed in, `exists` says whether this front's
 * cockpit shows them that account on this host, so a session it cannot open is
 * a chip with no link (critic U1). Whether the session is alive is the cockpit's
 * answer.
 *
 * Which accounts the cockpit shows a person is resolved for that person
 * (`shownAccounts`, lib/cockpit-accounts.ts, jgwill/Miadi#1165): the factory's
 * own account, and each other account that resolves to them and that this host
 * lets the factory read.
 */

import type { ArtefactInfo } from "@miadi/reference-ui"
import { tideAccountAddress, type TideAccount } from "@miadi/tide-contract"
import { tmuxCockpitRoute, type ParsedTmuxUri } from "@/app/chronicle/lib/dsl"
import { signInHref } from "@/lib/community/return-path"
import { factoryAccount } from "@/lib/cockpit-accounts"
import { sameTideAccount } from "@/lib/tide-account-rows"

/** The accounts this front's cockpit shows one viewer. */
export interface CockpitShown {
  factory: TideAccount
  others: TideAccount[]
  /** True when the viewer is a person who holds nothing on the factory's own account (lib/cockpit-accounts.ts). */
  factoryHidden?: true
}

/** What the cockpit shows a signed-in reader nobody resolved accounts for: the factory's own account. */
const factoryOnly = (): CockpitShown => ({ factory: factoryAccount(), others: [] })

const accountOf = (parts: Pick<ParsedTmuxUri, "account" | "host">): TideAccount => ({ user: parts.account, host: parts.host })

export function tmuxInfoOf(parsed: ParsedTmuxUri, options: { signedIn?: boolean; shown?: CockpitShown } = {}): ArtefactInfo {
  return { kind: "tmux", id: parsed.id, exists: options.signedIn ? cockpitShowsTmux(parsed, options.shown) : true, title: parsed.session }
}

/**
 * Whether the cockpit shows the viewer the account an address names. The answer comes from
 * what was resolved for the viewer, never from a comparison with the account this service
 * runs in: that account is one entry of `shown`, and a person's other accounts are the rest.
 */
export function cockpitShowsTmux(parts: Pick<ParsedTmuxUri, "account" | "host">, shown: CockpitShown = factoryOnly()): boolean {
  const named = accountOf(parts)
  return [...(shown.factoryHidden ? [] : [shown.factory]), ...shown.others].some((account) => sameTideAccount(account, named))
}

export type TmuxDoorAnswer = { location: string } | { elsewhere: string }

/**
 * Where the open door sends one address. Sign-in comes first for every address,
 * so a visitor's guess learns nothing about this host's name or account. The
 * cockpit keeps its own door for who may steer a pane. A session of another
 * account the cockpit shows opens with that account named in the link, so it
 * never opens a session of the same name in the factory's own account.
 */
export function tmuxDoorAnswer(
  parsed: ParsedTmuxUri,
  uri: string,
  signedIn: boolean,
  shown: CockpitShown = factoryOnly(),
): TmuxDoorAnswer {
  if (!signedIn) return { location: signInHref(`/api/chronicle/open?uri=${encodeURIComponent(uri)}`) }
  if (!cockpitShowsTmux(parsed, shown)) {
    return { elsewhere: `${parsed.canonical} is a tmux session of account ${parsed.account} on ${parsed.host}. The cockpit on this front does not show it: open it as ${parsed.account} on ${parsed.host}.` }
  }
  const other = shown.others.find((account) => sameTideAccount(account, accountOf(parsed)))
  return { location: other ? `${tmuxCockpitRoute(parsed)}&account=${encodeURIComponent(tideAccountAddress(other))}` : tmuxCockpitRoute(parsed) }
}
