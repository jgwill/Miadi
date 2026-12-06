/**
 * What a listed session says about whose it is and what the viewer may do with it
 * (jgwill/Miadi#1165). The listing resolves it (`reach`, lib/cockpit-accounts.ts); this file
 * only words it, for the cockpit's rows and its inspector. Pure, and safe in a client bundle.
 */

/** A row's `reach` as the listing routes answer it. */
export interface PaneReach {
  capability: "own" | "session_full" | "session_witness"
  /** "seat", "relation", "session grant" or "ceremony seat". */
  source?: string
  /** The name of the person who holds the session's account. */
  owner?: string
}

export interface ReachWords {
  kind: "own" | "full" | "witness"
  /** The chip on a row: "Guillaume's · you witness". */
  short: string
  /** The same as separate facts, for a line that parts its facts itself: ["Guillaume's", "you witness"]. */
  facts: string[]
  /** One sentence, for the inspector and the chip's hover. */
  long: string
  /** False for a witness: no control that writes to the session is drawn. */
  writes: boolean
}

const of = (owner?: string) => (owner ? `${owner}'s` : "another person's")

export function reachWords(reach: PaneReach, options: { account?: string | null } = {}): ReachWords {
  // A grant on one session says so: the person's other sessions are not reached by it.
  const one = reach.source === "session grant"
  // An agent holds it through the person it serves (jgwill/Miadi#1203): the person's trust, at the reach they chose.
  const agent = reach.source === "agent of"
  switch (reach.capability) {
    case "own":
      return { kind: "own", short: "yours", facts: ["yours"], long: `Your own session${options.account ? `, in your account ${options.account}` : ""}. You read it and steer it.`, writes: true }
    case "session_full":
      return {
        kind: "full",
        short: `${of(reach.owner)} · ${agent ? "full, as an agent" : `full trust${one ? ", this session" : ""}`}`,
        facts: [of(reach.owner), agent ? "full, as an agent" : `full trust${one ? ", this session" : ""}`],
        long: agent ? `${of(reach.owner)} session. The person you serve reaches it and gave you full reach: you read it and steer it.` : `${of(reach.owner)} session. You hold full trust on ${one ? "this session" : "their sessions"}: you read it and steer it.`,
        writes: true,
      }
    case "session_witness":
      return {
        kind: "witness",
        short: `${of(reach.owner)} · you witness${one ? " this session" : agent ? ", as an agent" : ""}`,
        facts: [of(reach.owner), `you witness${one ? " this session" : agent ? ", as an agent" : ""}`],
        long: agent ? `${of(reach.owner)} session. The person you serve reaches it and gave you witness: you read it and steer nothing.` : `${of(reach.owner)} session. You witness ${one ? "this session" : "their sessions"}: you read it and steer nothing.`,
        writes: false,
      }
  }
}

/**
 * Whether a row says its reach: every session a relation gives, and the viewer's own sessions
 * in another account than the cockpit's. The viewer's own sessions in the cockpit's account are
 * the ordinary row.
 */
export function showsReach(reach: PaneReach | null | undefined, otherAccount: boolean): reach is PaneReach {
  return Boolean(reach) && (reach!.capability !== "own" || otherAccount)
}

/**
 * Who is listed a person's sessions, as one string: each active relation over all their sessions,
 * its holder and what it gives. A start plan shows who that is, and its confirm sends this back, so
 * a start is refused when the answer changed since the plan was shown.
 */
export function listedToFingerprint(reached: readonly { holder_id: string; state: string; grants: readonly { kind: string; scope: string }[] }[]): string {
  return reached
    .filter((r) => r.state === "active")
    .flatMap((r) => r.grants.filter((g) => g.scope === "all").map((g) => `${r.holder_id}=${g.kind}`))
    .sort()
    .join(",")
}
