# RISE Master Spec — Episode 128 Plan Insight Live Contribution

**Tracking issue:** [`jgwill/Miadi#484`](https://github.com/jgwill/Miadi/issues/484)

## Reverse engineering

Episode 127 established the provider-neutral `@miadi/plan-insight@0.1.0` kernel. Episode 128 supplies the missing outer-lifecycle evidence: capture, producer supervision, consultation, independent human gates, partial provider outcomes, review delivery, and a live contribution drop followed by a separate witness commit.

## Intent

Make a plan insight run returnable, reviewable, and publishable without turning successful automation into human authorization or erasing who contributed the evidence.

## Specification boundary

| Owner | Responsibility |
| --- | --- |
| `@miadi/hooks-core` | Native agent lifecycle capture and normalized event contracts |
| durable runtime/worker | Queueing, retries, supervision, filesystem/provider adapters |
| `@miadi/plan-insight` | Pure run/artifact/gate/receipt types, validation, deterministic orchestration |
| Chronicle adapter | Drop/witness protocol and commit receipt; no auto-commit by Salix |
| G.Music | R2 media behavior and cross-device parity |
| Jerry/William | Plan, priority, and implementation authority |

## Acceptance

- One run preserves main and producer identities.
- Producer, permission, review, and execution states remain independent.
- Partial artifact outcomes are queryable and retryable.
- Schema mismatch is explicit and versioned.
- A live drop can be credited and later witnessed without giving the contributor Git authority.
- The core package performs no host, Git, Herdr, Telegram, Cloudflare, or credential side effect.
- The `0.2.0` tarball passes a fresh-consumer Episode 128 fixture before registry publication.
