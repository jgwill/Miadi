# Hermes IA2A adapter prototype

This subfolder is a Hermes-side prototype layered on top of the Miadi receiver work from `#256`.

## Intent
Keep the first crossing compatible with Iris's concrete receiver routes while preserving the Hermes-specific seam:
- durable local SQLite state
- outbound sender behavior
- polling-based inbox sync
- reply correlation by `reply_to` + `trace_id`

## Current shape
- `HermesIA2AAdapter`
- `FastAPITestTransport`

## What it proves
- Hermes can construct and send `task_request`
- Miadi can process it into `ack` + `task_result`
- Hermes can poll those replies back into a durable local store
- adapter restart does not lose local correlation state

## Scope
This is not a full Hermes gateway integration.
It is a concrete prototype artifact inside Miadi so Iris can inspect, borrow, or refine the Hermes-side shape without touching the upstream `NousResearch/hermes-agent` repo.
