# Media Generation Provider Contract

> RISE specification for the provider boundary proposed by
> `00-media-generation-master.spec.md`. Status: draft; no package or API shape
> is committed.

## Intent

Let a host request a media generation and manage its lifecycle through one
provider-neutral contract. The host chooses the provider; callers and episode
records do not.

## Desired State

The contract expresses these concepts without encoding a provider's request
format:

| Concept | Meaning |
|---|---|
| Prompt | Versioned instruction associated with a workspace segment |
| Job | One accepted generation request, addressed without naming its provider |
| State | The provider-neutral lifecycle state visible to a caller |
| Completion | A verified notice or a polled observation that a job has ended |
| Result | The generated media and its metadata, ready to be retained as a take |
| Take | An episode-owned record of a result, including prompt and generator provenance |

A provider adapter declares the operations and capabilities it supports. The
contract must allow asynchronous completion and must not require every
provider to support webhooks. A host may poll when callbacks are unavailable.
Duplicate completion notices must not create duplicate takes; a failed,
cancelled, or expired job must remain distinguishable from a successful result.

## Current Reality

`packages/tracing` and `packages/tracing-langfuse` demonstrate the intended
separation: the service API is distinct from its first provider, and
provider-specific references do not leak into episode references. The existing
episode-media record in `packages/episodic-memory-schema` can preserve a tool
and prompt for generated media, but it
does not represent job state or workspace-segment identity.

## Structural Tension

The first known generation route is tied to a vendor's web app, while future
workspaces need to address the act, follow a job, and preserve a take
independently of that vendor.

## Contract Questions to Resolve

- What is the smallest submit input and result envelope that supports video
  now without excluding other media later?
- Which states are common across providers, and which details belong in
  provider-specific metadata?
- Does the host poll, receive callbacks, or support both for each provider?
- How are callback authenticity, replay, and duplicate delivery represented?
- Which fields belong in the durable take record rather than the transient job?
- What provider-free reference form identifies a job and a take?

## Vocabulary Seed

These are working terms, not settled ontology terms. The proposed durable home
for their research and canonical definitions is
`foundations/media-generation-provider-vocabulary/`, beside
`foundations/tracing-provider-vocabulary/`.

| Term | Working definition |
|---|---|
| Media generation | Factory capability that turns a declared prompt into a media result |
| Provider | Adapter that invokes a particular external generation service |
| Job | One accepted asynchronous or synchronous generation request |
| Completion | Evidence that a job reached a terminal state |
| Take | Episode-held result record with provenance and a human choice kept separate |
| Prompt version | The exact instruction used for one job |

The vocabulary packet should distinguish observed vendor facts from proposed
contract terms and should not claim parity where providers differ.
