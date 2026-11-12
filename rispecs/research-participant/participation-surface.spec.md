# Participation surface

What this enables: an assistant connected under a seat sees the tools that fit its responsibility, finds its way into an inquiry, and contributes as the conversation moves.

## Desired Outcome

What a seat is shown is what it may do. What it reads is what it was given. What it writes says who wrote it and in what capacity.

## Current Reality

The connector builds one server per request for a known person, registers the same tools each time, and checks the tier at call time. Reads are bounded by tier and not by inquiry.

## Discovery

- For a seat, the tool list is the profile's allowlist. A tool outside it is not listed and cannot be called.
- `get_capabilities` answers the seat's name, accountable person, profile and version, client profile, grant expiry, audience, the tools it holds, and the capture and delivery policy.
- The server's instructions say so for a seat, in place of "every tool is offered on every connection".
- Connections made by a person keep today's list for now.

### The allowlist for `external_research_contributor`

| group | tools |
|---|---|
| discover | `get_capabilities` |
| orient, audience-filtered | `get_participation_context`*, `get_context`, `search`, `fetch`, `get_evidence`, `read_episode_file`, `review_versions`, `list_records`, `handoff_status` |
| contribute | `begin_contribution`*, `checkpoint_contribution`*, `append_observation`, `open_inquiry`, `link_records`, `record_handoff`, `update_handoff` (its own records) |
| deliver | `deliver_contribution`*, `get_contribution`* |

`review_lookup` is outside version 1: its search runs over the whole review service. `search` gives a seat the reviews its audience admits.

Whatever a profile lists, the connector keeps a floor no seat holds: `SEAT_NEVER` in `src/participation.ts`. `get_contribution` is offered to people too, so the person who answers for a seat and the write tier read what it delivered.
| propose, always awaiting a person | `propose_work`, `revise_pending_request`, `get_run_result`, `get_request_history` |

\* new.

Everything else is outside the profile, including `list_sessions`, `get_session`, `save_research`, `request_authorized_run`, `request_session_steer`, `show_decisions`, and every other `request_*` tool. A later profile version may add them.

## Audience

- A read is allowed when its target is an audience entry, a file of an episode entry, a connector record the seat made or that cites an entry, or, for an entry with `include_linked`, a reference a `link` record ties to it.
- Miadi holds the audience on the grant and describes it on the seat's `GET /api/identity/me`. The connector applies it to every read and every record, since a seat reaches Miadi only through it.
- A target that cannot be resolved is left out.
- Every Miadi reference a seat's record cites must be admitted. A URL or a DOI points outside Miadi and may be cited freely. A record cites at least one admitted reference or names its contribution.
- Search and context answers report what was left out as a count and a reason, never as titles.

## New tools

### get_participation_context

Input: `inquiry` (optional), `since` (optional), `cursor` (optional).

Returns one bounded bundle: the inquiry and its intention, open questions, pending decisions, prior results, permitted contact cards (responsibility and routing, never an address book), what changed since the last visit, and:

```ts
{ as_of: string; sources: Ref[]; stale: Ref[]; omitted: { count: number; reason: string }[]; next_cursor?: string }
```

Ambiguous names are returned as candidates. An id that does not exist is `not_found`.

### begin_contribution

Input: `inquiry`, `intention`, `mode` (`conversation`, `evidence_check`, `research`, `architecture_analysis`, `implementation_proposal`), `input` (`{ text }`, `{ redacted_text }` or `{ reference }`), `capture_policy` (`full`, `reference_only`, `none`), `resume_of` (optional), `idempotency_key`.

Returns `contribution_id`, `input_ref`, `context_snapshot_ref`. The original input is stored apart from anything the assistant later writes about it.

### checkpoint_contribution

Input: `contribution_id`, `progress`, `open_branches`, `next_action`, `idempotency_key`. Returns continuation state.

### get_contribution

Input: `contribution_id`. Returns its state, records, deliveries, receipts and pending handoffs. It is what a later session reads to resume.

## Attribution

Every record made under a grant carries, set by the server:

```ts
{
  person_id: string;             // the seat
  on_behalf_of: string;          // the accountable person
  client_profile: { id: string; version: number };
  grant_id: string;
  contribution_id?: string;
  claimed_model?: string;        // labelled as self-reported
}
```

Role or actor fields in a payload are ignored. The existing write tools accept `contribution_id` as an optional argument.

Claim categories gain `source_claim`, `participant_account` and `assistant_interpretation`, beside the existing five. A correction of an earlier statement links to it and leaves it in place.
