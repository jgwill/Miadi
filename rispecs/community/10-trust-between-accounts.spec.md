# Trust and witnessing between accounts: the relation, its capabilities, the grant and its resolution

**Issue:** jgwill/Miadi#1164 (M6), one of the seventeen issues of jgwill/Miadi#1130.
**Kind:** design only. Nothing here is implemented. Parts 1 to 4 are complete. Part 5 is an outline.
**Written:** 2026-12-02, lane L4 of the build window, seat `t8-seventeen-L4-design-261202-2612020519`, in Episode 585 (miadi-chronicle://585).
**Read before writing:** jgwill/Miadi at `ab37b119`, jgwill/medicine-wheel at `3616ec6` and W3 at `8de0958`, the chronicle wheel at ilex:8040 on 2026-12-02 at 05:30 EST, jgwill/Miadi#1106, #1164, #1171, M5a's field shape as lane L1 wrote it at 05:25 EST (branch `feat/1162-tide-contract-account`, not merged when read), W3's signature as lane L3 wrote it at 05:34 EST.

**The names of this design are accepted as written (H6). The answer is recorded in Episode 585's `held.md`, on 2026-12-02 at 18:20 EST and in the entry of 2026-12-03 at 01:14 EST. They are the names of the code.**

## The question

What does one person hold toward another so that the second person's sessions appear in the first person's cockpit, at a capability the second person chose, and so that nothing appears when nothing was configured?

## Current reality

- A person's account is `{host, user}`, addressed `<user>@<host>`. The wheel keeps a person's accounts in `local_accounts` (`community-identity/src/people.ts`). On the wheel today: Guillaume holds `guillaume@gaia` and `jgi@gaia`, Mia holds `mia@gaia`, Ava holds `ava@gaia`.
- The :3335 cockpit runs as `mia` on gaia. It lists every pane of that account to any reader (`app/api/tide/terminals`, reader tier). What a person may do to a pane is decided by the seven Tide permissions of jgwill/Miadi#1106 and by `admin`. Mia and Ava hold `admin` for now (#1106).
- No person's sessions in another account appear anywhere. Making them appear is M5b (jgwill/Miadi#1165), and M5b waits on this design.
- The wheel already keeps relations between persons with what passes along them. An agent's service relation (`SERVES`) carries `context.grants`, each `{kind, scope}` (`ontology-core/src/types.ts:188`, `RelationGrant`), with the rule "nothing passes along a relation unless it is named here". A relation also has a state (`proposed`, `active`, `paused`, `ended`), `stated_by` and `state_set_by`.
- On the wheel today, Guillaume `holds-responsibility-for` Mia, Mia `SERVES` Guillaume and Mia is `BORN_FROM` Guillaume. Ava has no kinship edge.

## Desired outcome

A relation record exists for each direction a person configured. Each carries grants stated as (holder, target, capability, scope), in one capability vocabulary built from #1106's names. A cockpit resolves every session it could show to its owner through W3 and to a capability through these records, and shows nothing it cannot resolve. Guillaume's configuration of 2026-12-01 is expressible as four records and resolves as he stated it.

## Terms

One vocabulary. Where a term comes from is in the last column.

| term | meaning in this design | from |
|---|---|---|
| person | a node on the wheel, human or agent, that can hold accounts | the wheel (`Person`) |
| account | `{host, user}`, addressed `<user>@<host>` | M5a `TideAccount`, the wheel's `local_accounts` |
| session | a tmux session running in one account, with its panes and the agent in them | the tide contract |
| permission | what a person may do on Miadi, from their role or given to them alone (`grants` on their node) | #1106, `lib/community/permissions.ts` |
| act | one thing done to a session, named by the #1106 Tide permission that gates it today | #1106 (the seven names) |
| relation | what one person holds toward another person's sessions, in one direction | #1164 |
| capability | a named set of acts | #1164 |
| grant | (holder, target, capability, scope): one capability at one scope, on a relation | #1164, stored as the wheel's `RelationGrant {kind, scope}` |
| scope | how far a grant reaches: all of the target's sessions, or one session | #1164, #1171 |
| own seat | one's own sessions: every act, with no grant | Guillaume ("it is the seat itself", #1164) |
| witness | the capability to see and observe, never steer | Guillaume (#1164) |
| full trust | the capability to do every act, at the scope of all sessions | Guillaume (#1164) |
| full control | the same capability at the scope of one session | Guillaume (#1171) |

**Two words already mean something else in this repository.**

- `grant` also names a permission given to one person (`personGrantsOf`, the `grants` array on a person's node). A grant in this design lives on a relation and never in that array.
- `witness` is already a permission id of the community suite: "Witness another participant's turn" (`lib/community/permissions.ts:150`, checked at `app/api/ceremony/[id]/turns/[beatId]/witness`). The capability therefore takes another id. Its label stays "witness".

## Part 1. The relation record

One record per ordered pair of persons, from the holder to the target. A pair configured both ways is two records, each stated on its own.

| field | holds | rule |
|---|---|---|
| `holder` | the person who sees or steers | a person node id |
| `target` | the person whose sessions are reached | a person node id, never the holder |
| `grants` | the grants of this pair (part 3) | at least one while the relation is active |
| `state` | `proposed`, `active`, `paused` or `ended` | only `active` resolves (part 4) |
| `words` | the relation in the words of the one who stated it | required, as the wheel requires for an agent's relations |
| `stated_by` | who stated it | a person node id, checked against the signed-in person by the door that writes it |
| `state_set_by` | who last moved its state | a person node id |
| `since`, `updated` | when it was first stated, and last changed | ISO times |

**What it does not carry.** No account, no host and no session list. A relation is between persons. It covers every account the target holds, on every host, because resolution finds the person behind each account through W3 (part 4). A new account given to the target is covered without touching the relation.

**No record, no reach.** Absence of a record means the holder sees none of the target's sessions. The design creates grants. It never presumes one. This keeps the bound of the recording: "it's not everybody that's going to be able to list and view all the sessions for privacy."

**Who may state a relation (D1).** The target, or a person the wheel records as holding responsibility for the target (`holds-responsibility-for`). The person whose sessions are reached decides, or the one who answers for them. Alternative: a person holding `manage_people` may also state any relation, as roles are given today. That alternative lets an admin open anyone's sessions to anyone, which the privacy bound rules out. The same rule decides who gives a session grant (M10, `paper-M10-shared-session-grants.md` in Episode 585).

**Admin does not reach across accounts without a relation (D2).** `admin` passes every permission check in Miadi today. For a session in another person's account, `admin` passes nothing by itself. Resolution always needs a record. Reason: the privacy bound above, and #1106, which moves Mia and Ava off `admin`. Alternative: `admin` reaches every session, as it passes every gate today. That alternative makes the bound depend on who holds `admin`.

### Where relation records are kept: a line for Guillaume

This decides whether M6's implementation needs a medicine-wheel suite publish, a Miadi bump and an ilex upgrade (`mw-fw-upgrade`). The design above holds the same shape in every option, so it does not wait on this.

| option | where | what it costs | what it gives |
|---|---|---|---|
| **O1, recommended** | a governed edge on the wheel, holder to target, with the grants in `context.grants` | a new edge name in `ontology-core/src/kinship.ts` (name: `reaches-sessions-of`, inverse `sessions-reached-by`), a reader in `community-identity`, then the suite publish, the Miadi bump and the ilex upgrade | the relation sits where persons and their other relations are. It is read the same from every host, which M7's multi-host phase needs. State, `stated_by` and `state_set_by` already exist on the wheel's relations |
| O2 | a Miadi file, `/srv/miadi/identity/session-relations.jsonl`, beside `account-proposals.jsonl` | no wheel change | host-local: eury's factory would not see gaia's relations, and the wheel would not know them |
| O3 | the holder's person node metadata, beside the personal `grants` | no suite change | travels with the wheel, but it is not an edge: the target cannot read who reaches them without reading every person, and state and `stated_by` would be built a second time |

An existing edge was considered: Mia's `SERVES` edge toward Guillaume carries grants already, and "Mia holds full trust toward Guillaume" could be one of them. It covers only an agent and the person it serves. Ava serves neither Guillaume nor Mia on the wheel, and Guillaume toward Mia runs the other way. A dedicated edge covers every pair.

## Part 2. The capability vocabulary

The acts are #1106's. A capability is a set of them. No act gets a second name.

| act | gated today by (#1106 or the route) | witness | full trust or full control |
|---|---|---|---|
| see the session listed in one's cockpit: its name, account, state and agent | nothing per session: the cockpit lists every pane of the account it runs as | yes | yes |
| read the screen | `tide_peek` | yes | yes |
| read the agent's last reply | the fetch half of `tide_annotate` | yes | yes |
| read the drafts prepared for the session, never their words | `tide_drafts_read` | yes | yes |
| mark a reply | `tide_annotate` | no: a mark is written to be delivered to the agent | yes |
| deliver marks | `tide_deliver` | no | yes |
| type a message into a pane | the steer route's writer gate (`app/api/tide/steer`) | no | yes |
| press Enter | `tide_submit` | no | yes |
| decide on drafts | `tide_drafts_write` | no | yes |
| run drafts | `tide_drafts_run` | no | yes |
| any act added later | its own permission | no, until witness is widened by name | yes |

**The capabilities.**

| capability | grant kind id | acts |
|---|---|---|
| own seat | none: it is never granted | every act, on one's own sessions |
| witness | `session_witness` | the four reading acts above, nothing that writes to the session |
| full trust (scope: all) and full control (scope: one session) | `session_full` | every act, including acts added later |

Witness is a capability set and an organisational relation, as #1164 states. It reaches all of the target's sessions at the wide scope, and the target can read who witnesses them, because the relation is a record about the target (part 5).

**A grant confers its acts (D3).** On a session in another person's account, the grant alone allows its acts. The holder needs no #1106 permission beside it. Reason: Guillaume's instances need it. Jerry, granted full control of one session, "can do anything he wants with it" (#1171), and a person with no Tide permission must be able to receive that. The owner of the sessions is the one consenting. Alternative: a grant allows an act only when the holder also holds the act's #1106 permission (both needed). That keeps a factory-level check on typing into a terminal, and it makes witness depend on what an admin gave, which #1164's "a capability set of its own" rules out.

**What stays with #1106.** Acts on sessions of the account the cockpit runs as keep today's gates (F1 below). #1106's list of what Mia and Ava need gets one answer from this design: reaching another person's sessions is a relation, not `admin`.

## Part 3. The grant shape

A grant is (holder, target, capability, scope). Holder and target are the relation's two ends. Capability and scope are the wheel's `RelationGrant` fields `kind` and `scope`.

| field | values |
|---|---|
| `kind` | `session_witness` or `session_full` |
| `scope` | `all`: every session in every account of the target. `account:<user>@<host>`: every session of one account of the target, on any host (jgwill/Miadi#1321, jgwill/medicine-wheel#210). `session:<account address>/<session identity>`: one session, which M10 builds (jgwill/Miadi#1171). M10 settles what the session identity is |
| `granted_by` | who gave this grant: the target, or the one who answers for the target (D1) |
| `since` | when it was given |

`granted_by` and `since` are two fields more than `RelationGrant` holds today. Under O1 they arrive in the same suite change as the edge name.

**Rules.**

1. A relation holds at most one grant per scope. One scope, one capability.
2. At most one grant has scope `all`. Any number have scope `account:…` or `session:…`. On one session, its own scope answers first, then its account's, then `all`.
3. A grant whose kind or scope the reader does not know is left out, never guessed (the wheel's rule for service grants, `serviceGrantsOf`). The wheel's reader keeps one grant per kind. This reader keeps one per scope.
4. An account scope may name an account the target does not hold yet. It gives nothing until the target does, and the target reads it as not recorded yet.
5. Witness is given to any active person or agent on the wheel. Full trust is given to a person who holds an account on this host, because its holder types in the target's terminal.
6. Witness from a ceremony seat (M12, jgwill/Miadi#1172) is not a grant. It follows the seat, is not stored here, and joins resolution as its own source (part 4, step 5).

**Guillaume's configuration of 2026-12-01 as records.** Holder to target, one grant each, scope `all`:

```json
[
  {"holder": "Ava", "target": "Mia",       "grants": [{"kind": "session_witness", "scope": "all"}], "state": "active"},
  {"holder": "Ava", "target": "Guillaume", "grants": [{"kind": "session_witness", "scope": "all"}], "state": "active"},
  {"holder": "Guillaume", "target": "Mia", "grants": [{"kind": "session_full",    "scope": "all"}], "state": "active"},
  {"holder": "Mia", "target": "Guillaume", "grants": [{"kind": "session_full",    "scope": "all"}], "state": "active"}
]
```

Names stand for node ids: Guillaume `node:human:1789710464906:v02y5m`, Mia `node:human:1789710466321:95nnhl`, Ava `node:human:1789786084482:np9i46`. Under D1, Guillaume states the two records toward himself as target, and the two toward Mia because he holds responsibility for her. Mia could state those two as well.

## Part 4. Resolution through W3 and M5a

**Inputs.**

- From M5a (L1, 05:25 EST, on its branch): `TideAccount {host, user}`, optional and never null on `TerminalContext.account`, `TideTerminalTarget.account` and `TidePaneAgent.account`. `tideAccountAddress(a)` returns `<user>@<host>`. Absence means a producer older than the field, and "a consumer must not read absence as the viewer's own account".
- From W3 (L3, 05:34 EST, merged as jgwill/medicine-wheel `8de0958`, not yet released): `personByLocalAccount(nodes, account, options?)` in `@medicine-wheel/community-identity` (`src/people.ts`). It is pure: it reads the human and agent nodes passed in. It answers `{found: 'person', person}`, `{found: 'none'}`, `{found: 'several', person_ids}` or `{found: 'not_an_account'}`. The account is normalised (lower-case host, trimmed user) and compared exactly, so `gaia` and `gaia.tail3b11eb.ts.net` are two hosts. A deactivated holder comes back with `status: 'deactivated'`. Miadi calls it as `personByLocalAccount(await seatHolderNodes(), account)` once it takes the release after 0.27.20.

**The function.** Name: `sessionCapability(viewer, session)`. Viewer is a person id. Session carries its `account` (M5a) and its identity (M10). It answers a capability (`own`, `session_full`, `session_witness` or none) and its source (`seat`, `relation`, `session grant`, `ceremony seat`).

1. **No account on the session.** Answer none for every viewer from another account. The session is shown only where it is shown today, in the cockpit of the account it runs in.
2. **Owner.** `W3(nodes, session.account)`. Only `found: 'person'` with an active person gives an owner. `none`, `not_an_account`, `several` (no person is chosen for an account two persons claim) and a deactivated holder answer none.
3. **Own seat.** `owner == viewer` answers `own`. A person with several accounts holds all of them as their own seat: Guillaume in `jgi@gaia` sees `guillaume@gaia` as his own.
4. **Relation.** Read the active relation from the viewer to the owner. A grant with scope `session:<this session>` answers by M10's precedence rule (provisional: it governs its one session). Otherwise the grant with scope `all` answers.
5. **Ceremony seat.** M12's witness, when the viewer sits in a ceremony the session sits in. Its slot is here. Its build is M12's.
6. **Otherwise none.** The session does not appear in the viewer's cockpit.

An act is allowed when the answered capability contains it (part 2). The check runs at every act, not only when listing, so a revoked grant stops the next act.

**Cost.** One cockpit listing reads the viewer's relations once (every edge from the viewer) and calls W3 once per distinct account, not once per pane.

**Guillaume's configuration, resolved.**

| viewer | session in | step | answer |
|---|---|---|---|
| Ava | `ava@gaia` | 3 | own seat |
| Ava | `mia@gaia` | 4 | witness |
| Ava | `guillaume@gaia` or `jgi@gaia` | 4 | witness |
| Guillaume | `mia@gaia` | 4 | full trust |
| Mia | `guillaume@gaia` or `jgi@gaia` | 4 | full trust |
| Guillaume | `ava@gaia` | 6 | none: not configured (held, H4) |
| Mia | `ava@gaia` | 6 | none: not configured (held, H4) |
| Jerry, or anyone else | any of these | 6 | none |

## Findings

**F1. The cockpit is under this design (2026-12-03).** Until 2026-12-02 the :3335 cockpit gave its readers Mia's panes under #1106's permissions and `admin`, so Ava, `admin` for now, could steer them. Since jgwill/Miadi#1165 the cockpit resolves the factory's own sessions through part 4 for every signed-in reader (`lib/cockpit-accounts.ts`): Mia's sessions are Mia's own seat, Guillaume's by full trust and Ava's as a witness. A witness's typing and keys are refused (`lib/session-gate.ts`, "witness: observe only"). Guillaume checked it on 2026-12-03, signed in as Ava: "I was capable of viewing Mia's terminal, but I was not capable of steering them, which is a success."

**F2. Every session now carries its account (2026-12-03).** ironsilk 0.9.94 (fc971c3d, #1162) stamps each terminal with its account. On gaia the tide daemon runs 0.9.95 (`miadi-tide` 0.1.48), and all 117 terminal rows read on 2026-12-03 name `{ host: "gaia", user: "mia" }`. A row from another account that names no account, or another one, is dropped by the cockpit. A host's setup is in `docs/profile.md`, "One cockpit, several accounts on a host".

## Part 5. The configuration surface (outline only)

1. **On `/me`:** a card listing both directions. Who reaches my sessions, with each capability and scope, where I state, pause or end each relation. Whom I reach, read-only, with a way to leave a relation I hold. Built 2026-12-21 with the accounts of each relation, the agents who read through its holder, and, before a relation is ended or changed, what an agent falls back on through the person it serves (jgwill/Miadi#1321).
2. **On a person's page:** the same card for a person one answers for (an agent), under D1.
3. **On a session in the cockpit:** the session grant of M10, writing the same record with scope `session:…`.
4. **The door:** one write door that checks `stated_by` and `granted_by` against the signed-in person, following `lib/agent-kinship.ts`.
5. **Visibility:** a witness is always listed to the person witnessed.
6. **Open for the surface:** whether a relation starts `proposed` and holds only when the holder accepts it.

## Held for Guillaume

Written in Episode 585's `held.md`, not answered here.

- **H4.** Do Guillaume or Mia witness Ava's sessions in return? #1164 flags it as not stated.
- **H5.** Does Ava hold any capability beyond witnessing Mia and Guillaume? #1164 flags it as not stated.
- **H6.** The names: `session_witness`, `session_full`, the edge `reaches-sessions-of` and `sessionCapability`. Also whether "full trust" and "full control" are one capability at two scopes, as this design reads them. Answered in `held.md` on 2026-12-02 at 18:20 EST and on 2026-12-03 at 01:14 EST: the names are accepted as written, and it is one capability at two scopes.
