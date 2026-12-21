# A person's profile

A person in Miadi is a node on the chronicle wheel: a `human` node, or an
`agent` node when software holds the seat. The fields of a profile are read
from that node by `personFromNode` in `@medicine-wheel/community-identity`.
Miadi never keeps a second copy. Ref: jgwill/Miadi#874, jgwill/medicine-wheel#170.

## Fields

| field | stored at | who edits it | where |
|---|---|---|---|
| `name` | `node.name` | the person, an admin | `/me`, `/admin` person editor |
| `email` | `metadata.email` | the person, an admin | `/me`, `/admin`. One address is one person (jgwill/Miadi#705) |
| `github_handle` | `metadata.github_handle` | the person, an admin | `/me`, `/admin`. One handle is one person, compared without case. Since suite 0.27.1 |
| `local_accounts` | `metadata.local_accounts` (`[{ host, user }]`) | an admin, an approved proposal | `PATCH /api/identity/people/<id>`; shown in `/admin`. One account acts for one person. Since suite 0.27.3 |
| `role` | `metadata.role` | an admin | `/admin` |
| `status` | `metadata.status` | an admin | `/admin` (deactivate, reactivate) |
| `api_access` | `metadata.api_access` | an admin | `/admin` |
| `grants` | `metadata.grants` | an admin | `/admin`. Miadi's own field, read by `personGrantsOf` (`lib/community/permissions.ts`) |
| `being` | `node.type` (`human` or `agent`) | an admin | `/admin` |
| `direction` | `node.direction` | at creation | no form |

Tokens are never on the wheel. They live in `/srv/miadi/identity/credentials.jsonl`.

## The GitHub handle

The GitHub login the seat answers to, stored without the `@`.
`normalizeGithubHandle` accepts what GitHub accepts as a login: letters, digits
and single hyphens inside, at most 39 characters. A leading `@` is dropped.
The handle is kept as typed and compared without case, because GitHub logins
are case-insensitive.

| request | body | answer |
|---|---|---|
| `GET /api/identity/me` | | `person.github_handle` when set |
| `PATCH /api/identity/me` | `{ "github_handle": "miadisabelle" }`, or `null` / `""` to remove | `{ person }` |
| `GET /api/identity/people/<id>` (admin) | | `person.github_handle` when set |
| `PATCH /api/identity/people/<id>` (admin) | `{ "github_handle": "miadisabelle" }`, or `""` / `null` to remove | `{ person }` |
| `POST /api/identity/people` (admin) | `{ "name", "role", "github_handle" }` | `201 { person, token }` |

A value that is not a login answers `400`. A handle another person holds answers
`409`. Every change writes a `person.updated` audit entry with `github_handle`
(`null` when removed).

To find who holds a handle on the server, `personByGithubHandle(handle)` in
`lib/identity.ts`.

## Account proposals (jgwill/Miadi#887)

A person or an agent whose role carries `invite_members` proposes an account with
`POST /api/identity/proposals`:

```json
{ "name": "…", "email": "…", "github_handle": "…", "local_account": { "user": "…", "create": false },
  "role": "participant", "circle_ids": ["circle:…"],
  "relation": { "kind": "second_person", "to": "<person or proposal id>", "note": "…" }, "note": "…" }
```

It waits in `/admin` (Users tab) with its checks: the email and who holds it, whether the
GitHub account exists (read with `MIADI_FACTORY_GITHUB_TOKEN` when set) and who holds the
handle, whether the Unix user exists on this host and who it acts for, the role and what it
permits, the circles. Each check also says what was not checked. A problem blocks approval.

`POST /api/identity/proposals/<id>` with `{ "action": "approve" | "decline" | "recheck" }`
(`manage_people`). Approval creates the Unix user when `create` asks for it, creates the
person on the wheel with the email, handle, local account and role, binds the local account
to them, and mails an activation code. Registering with that code at `/register` activates
the prepared person: no second person, a first token, the seats the code opens. Approval is
the "ask" step of review miadi-review:d04556fd-b698-447e-95d2-7db2d03a379d, read by Episode 566.

## Local accounts

`scripts/ops/miadi-local-account`, installed root-owned at `/usr/local/sbin/miadi-local-account`,
is the one host action the app calls (`sudo -n`):

| command | does |
|---|---|
| `create <user>` | `useradd`, lingering user manager, tide daemon started |
| `bind <user> <person-id>` | token on stdin; writes `~/.miadi/person.env` (`MIADI_ACCOUNT_PERSON`, `MIADI_ACCOUNT_TOKEN`), sourced by the account's `~/.bashrc` and its `tide-runtime.service` |
| `tide <user>` | lingering user manager, tide daemon started with the stale-pid guard |
| `tide-read <user> <verb> …` | reads that account's tide as that account: `context`, `terminals [<domain>]`, `peek`, `transcript`, `drafts`, `pane-session` (jgwill/Miadi#1165), `usage` (jgwill/Miadi#850) |
| `tide-act <user> <verb> …` | acts on that account's sessions as that account: `type` (one line from stdin, at most 8000 bytes, no Enter), `key` (Up, Down or Enter, once), `session-new <name>` |

`tide-read` and `tide-act` are the one door from the factory's account to another account's
tide (`lib/account-door.ts`). The tool builds each command itself and writes one line per call
to the journal (tag `miadi-local-account`) and to `/var/log/miadi-local-account.log`, never the
text typed. It refuses nobody the sudoers line admits. The factory decides who may reach which
account (`lib/session-capability.ts`).

`MIADI_PERSON_TOKEN` keeps its meaning, the person an agent acts for, and is never written
by the helper. A person at a terminal is `MIADI_PERSON_TOKEN`, else `MIADI_ACCOUNT_TOKEN`:
`tan` and `miadi-chronicle` apply that one rule, and `miadi-config check` says who it names
(jgwill/Miadi#937). The session binding line records `account_person` from
`MIADI_ACCOUNT_PERSON` (miadi-session-observability 0.1.26).

### The subscriptions the accounts work with (jgwill/Miadi#850)

`/me` lists, under Subscriptions, each Claude Code and Codex subscription the reader's accounts are
signed in with, and those of the accounts whose sessions the reader reaches: its plan, how much of
each window is used and when the window resets. Accounts signed in with one subscription share its
limit and are listed together. `GET /api/identity/subscriptions` answers the same.

Nothing is typed in to register one. Each account's tide asks the programs of its account every
quarter hour (`tide usage`, no model turn), so a subscription appears once the account is signed in:
`claude auth login` or `codex login` in that account, by its holder. An account is a person's when the
wheel names it in their `local_accounts`. No address, token or organisation id leaves the account.

`tide usage continue off` stops an account's tide from telling the seats a usage limit stopped to go on
after the reset, and `--session NAME` does it for one session.

### One cockpit, several accounts on a host (jgwill/Miadi#1165)

The cockpit (`/tide`) runs in the factory's account and lists, beside its own sessions, the
sessions of the other accounts on the same host that the signed-in person may see. Each row says
whose session it is and what the reader holds on it (`lib/cockpit-accounts.ts`):

| the reader holds | the reader may |
|---|---|
| the own seat (the reader's own account) | every act |
| full trust (`session_full`) | every act, steering included |
| witness (`session_witness`) | see and read, never type or press a key |

The cockpit's New session form starts a session on a team in the factory's account, the default, or
in another account of the host that the person may start in: their own, and those of each person who
gave them full trust. The form and the plan name the account. A witness starts nothing there. A
plain shell in another account stays with the own seat (jgwill/Miadi#1301,
`rispecs/community/11-account-choice-in-team-session-form.spec.md`).

A relation covers every account of the person who gives it, or only the accounts they name, on any
host (jgwill/Miadi#1321). The card "Sessions and trust" on `/me` gives it, to a person or an agent
of the wheel, and lists who reads through whom. Full trust needs a holder with an account on this
host; witness does not. Through the API:

```bash
curl -X POST "$MIADI_URL_BASE/api/identity/session-reach" -H "Authorization: Bearer $MIADI_PERSON_TOKEN" \
  -H 'content-type: application/json' \
  -d '{"holder_id":"<person id>","kind":"session_witness","accounts":["jgi@gaia","jgi@hu"],"words":"<your own words>"}'
```

Said again, the accounts named replace the ones before. An entry that names no account refuses the
whole statement. The answer's `not_held` lists the accounts that give nothing yet, because the owner
does not hold them on the wheel.

An account on another host is read over SSH when the service names it. `MIADI_TIDE_SSH_ACCOUNTS`
lists the accounts the factory reads and steers, `MIADI_TIDE_SSH_OBSERVE` those it reads and never
types in, whoever asks. An account in both lists is only read.

A session that resolves to nothing for the reader is not listed. On gaia, a person signed in
as Ava sees Mia's sessions as a witness: Guillaume checked it on 2026-12-03, in Ava's account,
and could view Mia's terminal but not steer it.

What a host needs, in order. Measured on gaia on 2026-12-03.

1. **The app** runs a build that carries jgwill/Miadi#1165 (`main` from 2026-12-03). A fork
   receives it when it receives upstream `main`.
2. **The wheel** the app reaches serves `@medicine-wheel/*` 0.27.22 or later, which holds the
   `reaches-sessions-of` edge. The app's own `@medicine-wheel/community-identity` is `^0.27.22`.
   The ilex wheel runs 0.27.22.
3. **The door**, installed from this checkout:
   ```bash
   sudo install -o root -g root -m 0755 scripts/ops/miadi-local-account /usr/local/sbin/miadi-local-account
   sudo visudo -cf scripts/ops/miadi-tide-accounts.sudoers
   sudo install -o root -g root -m 0440 scripts/ops/miadi-tide-accounts.sudoers /etc/sudoers.d/miadi-tide-accounts
   ```
   The sudoers line names `mia`, the account the service runs in. On a host where the service
   runs in another account, change that name before `visudo -cf`.
4. **Each other account** is a Unix user (uid 1000 or more) with its own tide daemon, started
   with `sudo miadi-local-account tide <user>`. The daemon must run ironsilk 0.9.94 or later, the
   release that stamps each terminal with its account (`miadi-tide` 0.1.48 carries 0.9.95). A
   row that names no account, or another one, is dropped.
5. **The person holds the account** on the wheel: `local_accounts: [{ "host": "<host>", "user":
   "<user>" }]`, where `<host>` is the short host name in lower case (`hostname` up to the
   first dot). An approved proposal writes it. Otherwise `PATCH /api/identity/people/<id>`
   (`manage_people`). `/admin` shows it under "Local accounts".
   The factory's own account needs its holder too. Once its daemon stamps rows, a row of an
   account nobody holds resolves to nothing and is not listed for a signed-in reader. A row with
   no account, from a daemon older than ironsilk 0.9.94, is still listed as before. So on a host
   whose service account no person holds (on 2026-12-03 Mia held `gaia/mia` only), record the
   holder before the daemon is upgraded, or the cockpit empties for every signed-in reader.
6. **The relation** is stated on `/me`, in the card "Sessions and trust", by the person
   whose sessions are reached or by the one who answers for them (`holds-responsibility-for`).
   An admin is not that person. It is written by `POST /api/identity/session-reach`, as the
   wheel edge `reaches-sessions-of`, with the capability `session_witness` or `session_full`.

To check a host, as the account the service runs in:

```bash
sudo -n /usr/local/sbin/miadi-local-account tide-read <user> context >/dev/null; echo exit=$?   # 0
tail -1 /var/log/miadi-local-account.log                                                     # the call, named
```

Then sign in as the reader and open `/tide`. Each row names its owner and what the reader holds
("Guillaume's · you witness", "Mia's · full trust", "yours"). A witness who types or presses a key
is refused with 403 by `lib/session-gate.ts`.

## Adding a field

A field that describes the person goes upstream first, so every host that
reads the wheel reads it the same way (`skills/medicine-wheel-upstream-delivery`).

1. jgwill/medicine-wheel `src/community-identity/src/people.ts`: the field on
   `Person`, in `NewPersonSchema`, written by `personNode`, read by
   `personFromNode`, and a `<field>Patch(value | null, metadata)` that sets or
   removes it. Tests in `tests/community-identity.test.ts`, a README paragraph,
   a suite release.
2. Miadi: the type in `lib/community/client.ts`, the `PATCH` of
   `app/api/identity/me/route.ts` (when the person may edit it) and of
   `app/api/identity/people/[id]/route.ts`, and `POST /api/identity/people`.
   A field that names one person (an address, a handle) gets a
   `personBy<Field>` lookup in `lib/identity.ts` and a `409` on a duplicate.
3. The form in `app/me/page.tsx` and `components/admin/person-detail.tsx`.
4. A row in the table above.

A field only Miadi reads (as `grants` is) may stay in Miadi, in
`node.metadata`, read where it is used.
