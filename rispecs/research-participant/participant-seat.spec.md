# Participant seat

What this enables: a person brings an external assistant into Miadi under a seat of its own, gives it exactly the reach it needs, and can see and end that reach at any time.

## Desired Outcome

A seat exists that acts in its own name, has a person who answers for it, and holds credentials that open nothing beyond its responsibility.

## Current Reality

Agent-held people, roles, per-person permissions, labelled tokens, audit and a person's `/me` page exist. A token is not bound to a client, audience or expiry. A role's API tier is global.

## Data

### ParticipationProfile

Versioned and held as data, so changing a responsibility is an edit and a new version.

```ts
interface ParticipationProfile {
  id: "external_research_contributor";
  version: number;
  label: string;                 // "External research contributor"
  tools: string[];               // the allowlist, see participation-surface.spec.md
  may_stage_privately: boolean;
  may_propose_work: boolean;
  never: string[];               // refused whatever else is granted: publish, commit, push, issue,
                                 // steer, approve, decide consent, issue tokens, change roles
}
```

### ClientProfile

The only record that names a provider. Everything else refers to it by id.

```ts
interface ClientProfile {
  id: string;                    // "perplexity-research"
  version: number;
  provider: string;              // "Perplexity"
  label: string;
  transport: ("streamable-http" | "sse")[];
  sign_in: ("oauth" | "api_key")[];
  offers: ("orient" | "converse" | "investigate" | "contribute" | "deliver" | "continue")[];
  investigates_with: string[];   // abstract kinds: "web", "academic", "repository"
  observable: "connector_calls_only";
  limits: string[];              // "no background worker", "skills load when judged relevant"
}
```

### Seat

A person node on the wheel with `being: agent`, role `integration_ai`, `api_access: false`, and in its metadata:

```ts
interface SeatMetadata {
  participation_profile: { id: string; version: number };
  accountable_person_id: string; // required; an active human
}
```

### Grant

One per connection and environment, keyed by the credential it binds.

```ts
interface Grant {
  id: string;
  credential_id: string;
  seat_id: string;
  client_profile: { id: string; version: number };
  environment: string;
  audience: { ref: string; include_linked: boolean }[];
  issued_by: string;
  issued_at: string;
  expires_at: string;            // required; default 90 days, the connector's sign-in limit
  revoked_at?: string;
  revoked_by?: string;
}
```

Grants are kept beside the credential store, keyed by credential id, so the first milestone needs no upstream release.

## Behavior

### Resolving a seat

When a token resolves to a credential with a grant, the identity carries that grant, the profile and the accountable person. A revoked or expired grant opens nothing.

### The ceiling

- A grant-bound credential has **no general API tier**, whatever the role and the community's role grants say.
- It opens `GET /api/identity/me` and the participation surface. Anywhere else it is refused, naming the profile.
- The connector proves it is the caller with a key both services hold, `MIADI_CONNECTOR_KEY`, sent as `x-miadi-connector-key`. A seat's GET or HEAD carrying it reads at the read tier. Without it, or on any other method, the seat has no tier. Without a configured key, no request is vouched for, and a seat reads nothing.
- A seat holds no permission, so `may()` answers no for it and its permission list is empty.
- Every live credential of a seat with a profile is grant-bound. The doors that issue ordinary tokens refuse a profile seat and point to its grants.
- A seat cannot issue, revoke or list credentials, edit its own profile, change a role, or approve anything.

### Who may do what

| act | who |
|---|---|
| Create a seat, issue a grant, change an audience | a person holding `manage_people` |
| Read a seat and its grants | that person, or the seat's accountable person |
| Revoke a grant | that person, or the seat's accountable person |
| Change a seat's accountable person | a person holding `manage_people`, and the new person is told |

Deactivating the accountable person leaves the seat unable to act until someone else answers for it.

### Routes

| route | does |
|---|---|
| `GET /api/identity/me` | for a seat token, adds `seat`: profile, grant id, client profile, audience, expiry, accountable person. For a person, adds `accountable_for`: the seats they answer for |
| `GET /api/identity/seats` | seats the caller may read |
| `POST /api/identity/seats` | creates a seat with a name, a profile and an accountable person |
| `GET /api/identity/seats/{id}` | one seat, its grants and last use |
| `POST /api/identity/seats/{id}/grants` | issues a credential bound to a grant; the secret is shown once |
| `PATCH /api/identity/seats/{id}/grants/{grant}` | changes the audience |
| `DELETE /api/identity/seats/{id}/grants/{grant}` | revokes it and its credential |
| `GET /api/identity/participation-profiles` | the catalog and client profiles |

Every change writes an audit event. The audit store's actions are a closed list in `@medicine-wheel/community-identity`, so the existing actions carry the facts: `person.created` with `seat: true`, `token.issued` with the grant, `person.updated` for an audience or accountable change, and `token.revoked` with the grant.

## Screens

### Me

Adds a card, **Seats I answer for**, shown only when there are some.

- **Behavior:** each row names the seat, its client profile, its audience as links, its expiry and its last use. Revoke asks for one confirmation and takes effect within the declared delay.
- **Layout:** beside "My tokens", in the same row and list form.

For a seat's own view, `/me` shows who answers for it and offers no token, profile or role actions.

### Admin, People

Adds **Bring in a seat**: name, profile, accountable person. A seat's row opens its grants, with Issue, Change audience and Revoke, and the secret shown once.

Interface work follows `skills/miadi-ui-signature`.

## Limits

Identity answers are cached for 5 minutes, which is the declared delay for revocation. A seat is never kept as last known in Miadi, so while the wheel is out of reach its token opens nothing. The connector ends a seat's sign-in while Miadi cannot be reached, where a person's sign-in keeps its last answer. A seat is not seated in a circle in this work, because `visibility: circle` has no defined membership yet.
