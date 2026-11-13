# Participant seat

What this enables: a person brings an external assistant into Miadi under a seat of its own, gives it exactly the reach it needs, and can see and end that reach at any time.

Part of [`SPEC.md`](./SPEC.md) (jgwill/Miadi#976). This file owns the seat, its grants and credentials, the access ceiling, the identity routes and their audit. What a seat can do once connected is owned by [`participation-surface.spec.md`](./participation-surface.spec.md). The section [Related specifications and code](#related-specifications-and-code) lists the rest.

## The central rule

> A seat acts through credentials bound to explicit grants. Each grant names the client profile, environment, audience and expiry; the participation profile defines the permitted surface. Miadi lets a seat's credential reach its own who-am-I and the reads its connector vouches for, and nothing else; the connector holds every call to the profile's tools and the grant's audience. The accountable person answers for the seat and does not inherit its access, and the seat does not inherit theirs.

## Desired Outcome

A seat exists that acts in its own name, has a person who answers for it, and holds credentials that open nothing beyond its responsibility. Ending one connection ends that connection only, and everything the seat recorded stays.

## Current Reality

Built on branch `feature/research-participant-976` and tested there on 2026-11-11. Not deployed. [`STATUS.md`](./STATUS.md) lists what is built, what is not, and what is held for a person.

## The model

| thing | what it is | where it lives |
|---|---|---|
| Seat | An identity: a person node on the wheel with `being: agent` and role `integration_ai`. Who acted. | the chronicle wheel |
| Accountable person | The active human who answers for a seat. Exactly one at a time. | `accountable_person_id` in the seat's metadata |
| Participation profile | What a kind of seat may do: its tools and what it is never given. Versioned. | data in Miadi (`lib/research-participant.ts`) |
| Client profile | One client's description: its provider, how it signs in, what it offers, what Miadi can observe of it. Versioned. The only record that names a provider. | data in Miadi |
| Grant | One connection's bounds: seat, client profile, environment, audience, expiry. | `grants.json` beside the credential store |
| Credential | The secret one grant is bound to. Opaque: it carries no claims, and Miadi looks everything up from it. | the credential store (`credentials.jsonl`), hashed |
| Audience | The references a grant may read. | the grant |

How they relate:

- A seat holds one participation profile and has one accountable person.
- A seat has any number of grants. Each grant binds exactly one credential, names one client profile and one environment, and holds one audience and one expiry.
- A seat holds no credential outside a grant. A credential of a seat without a live grant opens nothing.
- Replacing the provider is a new client profile and a new grant on the same seat. The seat, its profile and its records stay.

**Accountability is not access.** The accountable person may read the seat and revoke its grants. They do not reach what the seat reaches through its grants, and the seat reaches nothing of theirs. Their own token keeps their own reach, and the seat's records name them as `on_behalf_of` without acting as them.

## Authorization

Two places decide, and both must allow a call.

**Miadi decides what the credential reaches** (`lib/identity.ts`, `lib/api-access.ts`):

1. The credential resolves to a seat only when its grant is live, its profile and client profile are known, and its accountable person is an active human. Otherwise it resolves to nobody.
2. A seat holds no permission. `may()` answers no, and its permission list is empty, whatever its role, a community grant or a per-person grant says.
3. A seat has no API tier of its own. It reads at the read tier on a GET or HEAD that carries the connector's key (`x-miadi-connector-key`, equal to `MIADI_CONNECTOR_KEY`, at least 32 characters). On any other method, or without the key, it has no tier.
4. On a route that resolves identity (`requireIdentity`, `requireReader`), a seat passes only on `GET /api/identity/me` or on a vouched GET or HEAD.

**The connector decides what the seat does** ([`participation-surface.spec.md`](./participation-surface.spec.md)): only the profile's tools exist on the seat's connection, minus a floor no seat holds, and every read and every record is held to the grant's audience.

The **environment** in a grant is a label for the people who read it. Nothing checks it.

Miadi's network gate (`lib/api-gate.ts`) runs first, as before: it admits reads from loopback and the trusted tailnet whatever token they carry. The ceiling binds the credential, not the network. A seat's credential used from outside reaches only what the rules above allow.

### A request outside the bounds

| request | where | answer |
|---|---|---|
| A seat's credential on any identity route other than `GET /api/identity/me`, not vouched | Miadi | `403 {"error": "A Research Participant seat reaches Miadi through the connector only", "seat": true}` |
| A seat's credential on an API route needing the read tier, not vouched | Miadi | `403 Forbidden`, naming the role as having no API access |
| A seat's credential writing, vouched or not | Miadi | refused as above: no tier, no permission |
| A credential of a seat with no live grant, an unknown profile, or no active accountable person | Miadi | `401 Sign in first`, as an unknown token |
| A seat's Miadi credential sent to the connector as a bearer | connector | `401`: a seat signs in through OAuth only |
| A sign-in whose client did not name this connector's `/mcp` as the resource | connector | `400` sign-in page saying so |
| A tool outside the profile | connector | not listed, and a call answers that the tool does not exist |
| A reference outside the audience | connector | the tool answers `outside_audience`, naming the person who can widen the grant |
| A connector without the key Miadi shares | connector | the tool answers `unavailable`, naming `MIADI_CONNECTOR_KEY` |

## Lifecycle

### Seat

| state | means | how it is reached |
|---|---|---|
| active | its grants can open | `POST /api/identity/seats` |
| deactivated | its credentials are revoked and open nothing | `PATCH /api/identity/people/{id}` with `status: "deactivated"` |

A deactivated seat keeps its node, its grants and every record it made.

### Grant

| state | means | how it is reached |
|---|---|---|
| live | not revoked, and its expiry is in the future | issued |
| expired | its expiry has passed | time; no event is written |
| revoked | revoked by a person; its credential is revoked with it | `DELETE …/grants/{grant}` |

A live grant still opens nothing while any of these holds. Miadi checks them on each request, and they do not change the grant's state:

- the seat is deactivated, which revokes its credentials;
- the accountable person is deactivated, missing or is a seat;
- the seat's metadata no longer names a profile Miadi knows, or the grant names a client profile it does not know;
- the grant names another seat than the credential's.

**When the accountable person is deactivated**, every grant of the seat stops opening at once and stays as it is. Naming another active person with `PATCH /api/identity/seats/{id}` makes the live grants open again. No grant has to be reissued.

**Required, not built:** a grant whose credential was revoked by deactivating the seat should read as revoked. Today it reads as live until it expires.

## Revocation and freshness

**In Miadi, every request is checked fresh.** For a seat's credential, Miadi reads the credential store, the grant, the seat's node and the accountable person's node on each request and keeps no last answer. A revoked or expired grant, a deactivated seat or a deactivated accountable person takes effect on the next request.

**In the connector, a seat's sign-in is checked at most every 5 minutes.** An OAuth access token lasts 8 hours and a sign-in 90 days. On each request the connector asks Miadi who the seat is, unless it asked in the last 5 minutes. Until that answer changes:

- tools that call Miadi stop at once, because Miadi refuses the credential: `get_context`, `get_evidence`, `read_episode_file`, `fetch` of an episode file. `get_participation_context` still answers from the ledger and lists each inquiry it could not resolve under `stale`;
- tools that stay in the connector's ledger, its staging or the review service keep working for up to 5 minutes: `list_records`, `handoff_status`, `search`, `fetch` of a review or record, `review_versions`, the contribution tools, `append_observation`, `open_inquiry`, `link_records`, `record_handoff`, `update_handoff`, `propose_work`, `revise_pending_request`, `get_run_result`, `get_request_history`;
- a changed audience reaches the connector at the same check.

**When Miadi or the wheel cannot be reached**, a seat fails closed. If the wheel cannot be reached, Miadi answers the wheel's error and the seat opens nothing. If the connector's 5-minute check cannot reach Miadi, it refuses the seat's access token with `401`. A person's sign-in keeps its last answer through such an outage, and a seat's does not.

**Required, not built:** `deliver_contribution`, `propose_work` and `revise_pending_request` ask Miadi who the seat is before they act, so a revoked seat cannot stage a delivery or ask for work in the 5 minutes.

## Data

### ParticipationProfile

```ts
interface ParticipationProfile {
  id: string;                    // "external_research_contributor"
  version: number;               // 1
  label: string;                 // "External research contributor"
  description: string;
  tools: string[];               // the connector tools it may be shown, see participation-surface.spec.md
  may_stage_privately: boolean;
  may_propose_work: boolean;
  never: string[];               // publish, commit, push, open_issue, steer_session, approve,
                                 // decide_consent, issue_token, change_role
}
```

### ClientProfile

```ts
interface ClientProfile {
  id: string;                    // "perplexity-research"
  version: number;               // 1
  provider: string;              // "Perplexity"
  label: string;                 // "Perplexity research"
  transport: ("streamable-http" | "sse")[];
  sign_in: "oauth"[];            // a seat never signs in with an API key
  offers: ("orient" | "converse" | "investigate" | "contribute" | "deliver" | "continue")[];
  investigates_with: string[];   // "web", "academic", "repository"
  observable: "connector_calls_only";
  limits: string[];
}
```

### Seat metadata

On the seat's wheel node, beside what any person node holds:

```ts
interface SeatMetadata {
  participation_profile: { id: string; version: number };
  accountable_person_id: string;
}
```

### Grant

```ts
interface Grant {
  id: string;                    // "grant:<uuid>"
  credential_id: string;
  seat_id: string;
  client_profile: { id: string; version: number };
  environment: string;           // default "production", at most 60 characters
  audience: AudienceEntry[];
  issued_by: string;             // the person id who issued it
  issued_at: string;
  expires_at: string;            // 1 to 90 days after issue, default 90
  revoked_at?: string;
  revoked_by?: string;
}

interface AudienceEntry {
  ref: string;                   // normalized, see below
  include_linked: boolean;       // also admit what a link record ties to this reference
}
```

An audience holds 1 to 50 references of at most 300 characters each, without spaces. Duplicates are kept once. References are normalized as stored and as compared: an episode (`563`, `ep563`, `miadi-chronicle:563`) becomes `miadi-chronicle://563`, keeping a file path after it; a review (`miadi-review://…`, `review:…`) becomes `miadi-review:<uuid>` in lower case; anything else is trimmed.

### GrantView

What the routes show of a grant. Never a hash or a secret.

```ts
interface GrantView {
  id: string;
  credential_id: string;
  client_profile: { id: string; version: number; label: string; provider: string | null };
  environment: string;
  audience: AudienceEntry[];
  issued_by: string;
  issued_at: string;
  expires_at: string;
  state: "live" | "revoked" | "expired";
  revoked_at?: string;
  revoked_by?: string;
  last_used_at?: string;         // when its credential last opened something
}
```

### SeatView

```ts
interface SeatView {
  seat: { id: string; name: string; status: "active" | "deactivated"; role: string; being: "agent" };
  profile: ParticipationProfile;
  accountable_person: { id: string; name: string | null; status: string }; // name null, status "unknown" when the node is gone
  grants: GrantView[];
}
```

## Routes

All routes answer JSON with `cache-control: no-store`. "Admin" means a caller whose role carries `manage_people`, which is never given to one person alone (`lib/community/permissions.ts`).

These errors hold on every route and are not repeated below:

| status | when |
|---|---|
| `401 {"error": "Sign in first"}` | no credential, or one that resolves to nobody |
| `403 {"error": "…", "seat": true}` | a seat's credential, outside the ceiling |
| `403 {"error": "Your role (<role>) does not carry manage_people"}` | an admin-only route, called by someone else |
| `400 {"error": "Body must be JSON"}` | a body that does not parse |
| the wheel's status, `{"error", "store": "chronicle-wheel"}` | the wheel refused or could not be reached |

### `GET /api/identity/seats`

- **Caller:** anyone signed in.
- **Answer:** `200 { seats: SeatView[], profiles: { id, version, label }[] }`. An admin gets every seat. Anyone else gets the seats they answer for, which may be none.

### `POST /api/identity/seats`

- **Caller:** an admin.
- **Body:** `{ name: string, accountable_person_id: string, profile?: string }`. `name` is required, at most 120 characters. `profile` defaults to `external_research_contributor`, at its latest version.
- **Answer:** `201 SeatView & { note }`, with `grants: []`. The seat holds no credential yet.
- **Errors:** `400` naming the missing name, an unknown profile, or an accountable person who is missing, not found, a seat, or not active.

### `GET /api/identity/seats/{id}`

- **Caller:** an admin, or the seat's accountable person.
- **Answer:** `200 SeatView`.
- **Errors:** `404 {"error": "No seat <id>"}` when the node is not a seat. `403 {"error": "Only the person who answers for this seat, or an admin, reads it"}`.

### `PATCH /api/identity/seats/{id}`

- **Caller:** an admin.
- **Body:** `{ accountable_person_id: string }`, an active human.
- **Answer:** `200 SeatView`.
- **Errors:** `404` not a seat. `400` as for creation.

### `GET /api/identity/seats/{id}/grants`

- **Caller:** an admin, or the seat's accountable person.
- **Answer:** `200 { grants: GrantView[] }`.
- **Errors:** `404`, `403` as for the seat.

### `POST /api/identity/seats/{id}/grants`

- **Caller:** an admin.
- **Body:** `{ client_profile: string, audience: (string | { ref: string, include_linked?: boolean })[], environment?: string, expires_in_days?: number }`.
- **Answer:** `201 { token, credential, grant: GrantView, note }`. `token` is shown once. Its label is `<client profile label> · <environment>`.
- **Errors:** `400` for an unknown client profile, an audience that is empty, too long or holds a non-reference, or an expiry outside 1 to 90 days. These are checked before the seat. `404` not a seat. `409 {"error": "<name> is not active"}` for a deactivated seat.

### `PATCH /api/identity/seats/{id}/grants/{grant}`

- **Caller:** an admin.
- **Body:** `{ audience }`, as for issuing. The audience is replaced whole.
- **Answer:** `200 { grant: GrantView }`.
- **Errors:** `400` audience. `404` not a seat, or `{"error": "No grant <grant> on this seat"}`. `409 {"error": "This grant is revoked"}`.

### `DELETE /api/identity/seats/{id}/grants/{grant}`

- **Caller:** an admin, or the seat's accountable person.
- **Answer:** `200 { grant: GrantView }` with `state: "revoked"`. Revoking a revoked grant answers the same and writes nothing.
- **Errors:** `404` not a seat or not its grant. `403` as for reading the seat.

### `GET /api/identity/participation-profiles`

- **Caller:** anyone signed in.
- **Answer:** `200 { profiles: ParticipationProfile[], client_profiles: ClientProfile[] }`.

### `POST /api/identity/people/{id}/tokens`

Unchanged for people. For a seat it answers `409` and points to its grants, so no seat holds a credential outside a grant.

## Who-am-I: `GET /api/identity/me`

`seat` and `accountable_for` are **fields of this route's answer**, computed on each request. They are not claims carried by a credential: a credential is an opaque secret. The connector reads `seat` and keeps it, as `participation`, with the seat's sign-in until its next check.

For a seat, the answer carries:

| field | value |
|---|---|
| `person` | the seat's person record |
| `permissions` | `[]` |
| `api_tier` | `"read"` on a vouched request, `null` otherwise |
| `seat.profile` | `{ id, version, label, tools, never }` |
| `seat.client_profile` | `{ id, version, label, provider, observable }` |
| `seat.grant` | `{ id, environment, audience, issued_at, expires_at }` for the grant of the credential used |
| `seat.accountable_person` | `{ id, name }` |

It carries no `accountable_for`.

For a person, the answer carries the usual fields and one of:

| field | value |
|---|---|
| `accountable_for` | `{ seat: { id, name, status }, profile: { id, version, label }, grants: GrantView[] }[]`, the seats they answer for, possibly empty |
| `accountable_for_unavailable` | `true`, when the wheel could not list the seats. Who-am-I still answers. |

A shared system token gets neither field.

## Audit

Each event is written after its change is stored. Writing never fails the change: an audit failure is logged and the answer stands. The audit actions are a closed list in `@medicine-wheel/community-identity`, so existing actions carry the facts. Every event records the actor (the caller's person id and name), the entity, the time, and the caller's address as `origin`.

| change | action | entity | metadata |
|---|---|---|---|
| a seat is brought in | `person.created` | `person`, the seat | `name`, `role`, `seat: true`, `profile: "<id>@<version>"`, `accountable_person_id` |
| the accountable person changes | `person.updated` | `person`, the seat | `name`, `seat: true`, `accountable_from`, `accountable_to` |
| a grant is issued | `token.issued` | `token`, the credential | `for` (the seat), `grant`, `client_profile: "<id>@<version>"`, `environment`, `audience` (a count), `expires_at` |
| an audience changes | `person.updated` | `person`, the seat | `name`, `seat: true`, `grant`, `audience` (a count) |
| a grant is revoked | `token.revoked` | `token`, the credential | `for` (the seat), `grant`, `by_admin` |
| a seat is deactivated | `person.deactivated` | `person`, the seat | `name`, `tokens_revoked: true` (written by the people route, as for anyone) |

Nothing is written when a grant expires or stops opening because its accountable person left. Those are read at each request, not changed.

## Screens

### Me

For a person who answers for a seat: a card, **Seats I answer for**, shown only when there are some or when they cannot be listed.

- **Behavior:** each seat is a row: a live glyph when one of its grants is live, its name, its profile and its id. Under it, one row per grant: its state glyph, client profile, environment, the first audience reference with a count of the rest, its expiry and its last use. Revoke unfolds under the row what it will do (the credential stops opening, the connector notices within 5 minutes, the other grants and the records stay, and it cannot be undone), then revokes on one press.
- **Layout:** above "My tokens".

For a seat looking at its own `/me`: a line naming who answers for it, its client and when its grant ends. No profile form and no token card.

### Admin, Seats

A tab beside Circles. The same rows for every seat, plus **Bring a seat in** (a name, the person who answers for it) and, on each seat, **Issue a grant** (environment, days, one reference per line). The secret is shown once in the token dialog.

Interface work follows [`skills/miadi-ui-signature`](../../skills/miadi-ui-signature/SKILL.md): every action is an icon, every state a glyph, a consequential act unfolds its plan first.

## Related specifications and code

| | owns |
|---|---|
| [`SPEC.md`](./SPEC.md) | the outcome, the vocabulary, decisions D1 to D7, the phases, acceptance checks C1 to C10 |
| [`participation-surface.spec.md`](./participation-surface.spec.md) | what a seat is shown on the connector, the audience rule on reads and records, the attribution a record carries, the new tools |
| [`contribution-delivery-and-trace.spec.md`](./contribution-delivery-and-trace.spec.md) | a contribution's life, private staging, the manifest and receipt, the operation log |
| [`research-participant.kin.md`](./research-participant.kin.md) | what this work relies on and what relies on it, and who holds which decision |
| [`STATUS.md`](./STATUS.md) | what is built, what is not, what is held for a person |
| [`foundations/external-research-contributor`](../../foundations/external-research-contributor/README.md) | why: delegation against impersonation (RFC 8693), token audience (RFC 8707), the cautions |
| `@medicine-wheel/community-identity` (jgwill/medicine-wheel) | people, roles, `being`, the credential store, the audit store and its action list. A change there goes upstream first |
| `lib/identity.ts` | resolving a credential to an identity, `may()`, `requireIdentity`, the seat's ceiling on identity routes |
| `lib/api-access.ts`, `lib/api-gate.ts` | the API tier, a seat's tier (`seatTier`), the network gate that runs before them |
| `lib/connector-attestation.ts` | the connector's key and how Miadi checks it |
| `lib/research-participant.ts`, `lib/seat-routes.ts`, `app/api/identity/seats/**` | profiles, client profiles, grants, the seat routes |
| `lib/community/permissions.ts` | per-person permissions, which a seat never holds |
| `packages/connector` (`src/oauth.ts`, `src/participation.ts`, README "A Research Participant seat") | the sign-in, the resource check, the 5-minute check, the profile's tools on the connection |
| `components/community/seats-card.tsx`, `components/admin/seats.tsx`, `app/me/page.tsx` | the screens above |

`rispecs/community/` was carried in from earlier work and is not the source of truth for identity. Its `STATUS.md` says so and points to the code above.

## Limits

- A seat sits in no talking circle. Seating it would let what is shared with that circle reach it outside its grant's audience, so whether a seat may sit in a circle is a later decision for its accountable person and the circle's facilitator.
- The environment of a grant is recorded and shown, and not enforced.
- The new accountable person is not told when a seat is moved to them. The audit event records it.
