# Application Checklist

## Phase 1: Multiverse Spec

- [ ] Add the terminology section distinguishing operational universe from Engineer/Ceremony/Story interpretive universes.
- [ ] Add Creative Advancement Scenarios for observer mode, universe focus, walking resume, and approval-gated action.
- [ ] Make R1+R4 the first proof slice.
- [ ] Add `UniverseContextState` and `ApprovalProposal` references.
- [ ] Clarify observer mode: read-only for shell/process/file effects, but local UI focus is allowed.
- [ ] Move Telegram to a later frontend after session continuity and proposal queues are stable.

## Phase 2: Context Layer Spec

- [ ] Add `UniverseContextState` as a Miadi-specific extension, not an AvaLangStack replacement.
- [ ] Add fields for universe ID, terminals, branches, windows, sessions, and proposals.
- [ ] Add a note about terminology collision with `ThreeUniverseState`.
- [ ] Reference the schema in `schemas/universe-context-state.v1.schema.json`.

## Phase 3: Miadi-Agent Spec

- [ ] Add the parity matrix from `04-miadi-code-parity-matrix.md`.
- [ ] Mark each capability as implemented, partial, spec-only, or deferred.
- [ ] Define the minimum runtime API surface for tasks, conversations, context reads, and capability declarations.
- [ ] Correct absolute path references where repo-relative paths are more stable.
- [ ] Update `runtime/hermes-agent` language to "target boundary" until the local boundary exists.

## Phase 4: Miadi-Agent A2A Spec

- [ ] Define concrete `task_request` and `task_result` payload schemas.
- [ ] Add the startup inbox handshake.
- [ ] Require `session_inheritance_ack` before child/runtime independent work.
- [ ] Add the IA2A compatibility map for `trace_id`/`reply_to` to `traceId`/`replyTo`.
- [ ] Mention existing Python IA2A alpha proof and tests.

## Phase 5: Root A2A Specs

- [ ] `00-a2a-master.spec.md`: replace simulated collaboration as the main proof with the real IA2A adapter flow.
- [ ] `01-message-broker.spec.md`: replace future `payload: any` with versioned envelope language and `payloadRef`.
- [ ] `03-http-api.spec.md`: add OpenAPI/JSON schema publication, auth, retry, ack/claim, expiry, and long-polling.
- [ ] `04-session-inheritance-and-agent-handoff.spec.md`: add `SessionContinuityPayloadV1` and child ack requirements.

## Phase 6: STC Spec

- [ ] Add `MultiUniverseTensionMap`.
- [ ] Add node types for operational universe, repository, branch, terminal group, agent session, chart, desired outcome, and action.
- [ ] Add edge types: `learns_from`, `parity_with`, `blocks`, `depends_on`, `continues`, `delegates_to`, `forks_from`.
- [ ] Add acceptance criteria for linking desired outcomes across repos and agent sessions.

## Phase 7: Wiki

- [ ] Add `Multiverse-Context-Layer.md`.
- [ ] Add `Operational-and-Interpretive-Universes.md`.
- [ ] Add `A2A-and-IA2A-Runtime-Handoff.md`.
- [ ] Add `Universe-Context-State.md`.
- [ ] Update `Home.md` links.
- [ ] Update `Miadi-Rispecs-and-Context-Layer.md`.
- [ ] Re-index the wiki in QMD.

## Final Validation

- [ ] Specs do not claim Telegram is implemented.
- [ ] Specs do not claim `NCP 9.1` unless a canonical source is added.
- [ ] Specs do not claim `runtime/hermes-agent` exists locally unless it is created or linked.
- [ ] Specs distinguish TypeScript A2A simulation from Python IA2A alpha adapter proof.
- [ ] Every mutating action routes through an approval proposal.
- [ ] R1+R4 proof slice can be tested without command execution.
