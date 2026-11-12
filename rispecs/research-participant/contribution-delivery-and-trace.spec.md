# Contribution, delivery and trace

What this enables: a result produced outside Miadi arrives inside it with its sources and limits, can be verified by a local agent, and leaves an honest account of what the platform saw.

## Desired Outcome

A delivery means bytes the platform holds and can prove. An account of the work says which parts the platform observed and which the participant reported.

## Current Reality

`save_research` stores a report byte for byte and returns its hash, and in the same act opens an issue, commits and pushes. The connector records decisions in its journal and emits no traces. `@miadi/tracing` exists.

## Contribution life

`open → checkpointed → delivered → handed_off → paused | closed`

Pausing or closing a contribution never closes its parent inquiry. A useful conversation may end at one observation.

## Delivery

### deliver_contribution

Input: `contribution_id`, the manifest's fields, `files` as inline text (at most 50 files and 2 MiB per call in version 1; parts with an `upload_id` are not built yet), `artifact_id` to add a version, `idempotency_key`.

Stored under the connector's state directory, `contributions/<contribution>/deliveries/<artifact>/v<n>/`, with `files/`, `manifest.json` and `receipt.json`, mode 0700 and 0600.

- Stores privately, in a staging area only the seat, its accountable person and the write tier can read.
- Creates **no** issue, commit, push or publication.
- Retrying with the same key returns the same receipt. A partial failure is reported as such, with what did get stored.
- Moving a staged delivery to the inquiry shelf, a repository or an issue is a request a person decides, with the usual `awaiting_approval` path.

### Manifest

```ts
interface DeliveryManifest {
  title: string;
  language: string;
  contribution_id: string;
  inquiry_ref: string;
  input_ref: string;
  context_snapshot_ref: string;
  files: { path: string; media_type: string; bytes: number; sha256: string }[];
  findings: { statement: string; claim_category: string; sources: SourceLocator[] }[];
  limitations: string[];
  open_questions: string[];
  next_actions: string[];
  audience: "private";
  reuse_restrictions: string[];
  capabilities_used: string[];   // as reported by the participant
}
interface SourceLocator {
  url?: string; doi?: string; retrieved_at?: string;
  review_version?: string; screenwalk_timestamp?: string;
  locator?: string;              // portable; never a chat-only citation marker
}
```

Copyrighted full texts are referenced, not copied.

### Receipt

```ts
interface DeliveryReceipt {
  artifact_id: string;
  version: number;
  storage: string;               // where it actually is
  verified: { path: string; bytes: number; sha256: string }[];
  audience: string;
  inquiry_ref: string;
  handoff: "stored" | "handoff_pending" | "acknowledged" | "accepted" | "implemented";
  side_effects: string[];        // empty for a private delivery
  partial_failures: string[];
  continuation: string;
}
```

The states are distinct: stored says the bytes are held, acknowledged says a recipient took it up, accepted says a person judged it, and implemented is claimed only with its evidence.

## Trace

A contribution outlives any one trace, so it is an identity of its own. A span represents one operation, and later asynchronous work links back to it.

```ts
interface ContributionEnvelope {
  contribution_id: string; inquiry_ref: string; input_ref: string; context_snapshot_ref: string;
  conversation_ref?: string;     // only when the host supplies one, never fabricated
  trace_id: string; span_id: string; causal_links: string[];
  actor: string; grant_ref: string; source_refs: string[]; audience: string;
  occurred_at: string; recorded_at: string; idempotency_key?: string;
}
```

- Connector middleware instruments every operation under a grant: tool, duration, outcome, the refusal's code, record and artifact ids, and side effects. Version 1 writes them to `<state>/operations.jsonl`, one line per call. Exporting them through the provider-neutral tracing layer waits for that layer to accept spans, and no specific tracing provider is named here.
- Real ids are generated server-side. An id from a conversation is not a trace id.
- Each event is labelled `server_observed` or `client_reported`. External searches and conversation turns are `client_reported` at most.
- Inquiry observations hold what telemetry cannot: a changed interpretation, a participant's correction, a disagreement, a non-coding contribution, a consent concern.
- A later observation refers to an earlier operation. Exported spans are not rewritten.

## Boundaries

- Hidden reasoning is not requested. A contribution stores concise rationale, evidence, uncertainty and decisions.
- Prompts and participant material stay in access-controlled storage, and telemetry carries references. `reference_only` and `none` are always available as capture policies.
- Ceremony and relationship material stays apart from engineering telemetry. Recording it is never a condition of observability.
- Permission to research is separate from permission to publish, fictionalize, generate dialogue, or use a voice or likeness.
- Authorized redaction and deletion stay possible, and append-oriented history does not require keeping withdrawn sensitive content.
