# Research Participant — status

Specified on 2026-11-08 on a secondary host. Nothing is implemented. This is the first pass of the inventory the brief asks for, read from source at `0c1764e0` and from one `get_capabilities` answer of `@miadi/connector` 0.1.31. "Source" means the code exists and was read, and says nothing of whether it runs as described. The implementing agent confirms each row on the main system and adds `deployed-and-tested` where it applies.

| requirement | state | anchor |
|---|---|---|
| Agent-held seat | source, and live for the Factory | `lib/miadi-factory.ts`, `app/api/identity/people/route.ts` (`agent: true`) |
| `integration_ai` role | source | `@medicine-wheel/community-identity` 0.17.5 `roles.js`, `lib/api-access.ts` |
| Per-person permissions | source | `lib/community/permissions.ts`, `lib/identity.ts` `may()` |
| Labelled, revocable tokens | source | `app/api/identity/tokens/route.ts`, `app/api/identity/people/[id]/tokens/route.ts` |
| Audit | source | `lib/identity.ts` `audit()` |
| Participation profile | missing | |
| Client profile | missing | |
| Grant: client, audience, expiry | missing | `CredentialRecord` has a label only |
| Accountable person | missing | |
| Tier held at a ceiling | missing | `lib/api-access.ts` `tierOfIdentity()` |
| Seats on `/me` and in admin | missing | `app/me/page.tsx`, `/admin → People` |
| Discover: identity, tools, services | partial | `packages/connector/src/tools.ts` `get_capabilities` |
| Discovery following reach | missing | `tools.ts` `registerTools`, `server.ts` builds one server per request and states every tool is offered |
| Enforcement at invocation | source, by tier and scope | `tools.ts` `requireTier`, `requireContribute` |
| Resource audience | missing as a grant, partial per door | episode files apply Miadi's audience and room rules, `research-shelf.ts` `canReadShelf`, `tools.ts` record redaction |
| Orient | partial | `get_context`, `search`, `fetch`, `get_evidence` |
| Begin or resume a contribution | missing | |
| Incremental contribution | source, ledger only, no contribution id | `append_observation`, `open_inquiry`, `link_records`, `record_handoff` |
| Checkpoint | missing | |
| Deliver bytes with a hash | source | `save_research` |
| Delivery without side effects | missing | `save_research` opens an issue, commits and pushes |
| Idempotent finalization | partial | parts with `upload_id` |
| Manifest and receipt | partial | `research-shelf.ts` reads back hash and commit |
| Route: handoffs, work proposals | source, live | `record_handoff`, `propose_work`, always awaiting a person |
| Record attribution beyond the person | missing | `records.ts`, actor |
| Claim categories, wider set | partial | `records.ts` `CLAIM_CATEGORIES` |
| Connector traces | missing | no use of `@miadi/tracing` in `packages/connector` |
| Token audience validation | missing | `oauth.ts` records `resource` and does not compare it |
| A token bound to the connector | missing | `oauth.ts` direct path, `people.ts` |
| Fresh check on sensitive writes | missing | 5-minute cache in `oauth.ts`, outage fallback in `oauth.ts` and `lib/identity.ts` |

Intentionally excluded: session steering, approvals, consent decisions, token issuance and role changes by the seat, and any background worker on the client's side.

The next person to read this file should also read jgwill/Miadi#976 for what has moved since.
