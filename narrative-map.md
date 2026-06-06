# Narrative Map — feat/miadi-agent-runtime-250

## Timeline of this iteration

1. **Drafted KUbuntu environment context orchestration prototype**
   - Created a concrete architecture that names the infrastructure layer as Environment Context Fabric (ECF).
   - Split concerns into observation, context graph, orchestration, and actuation planes.
   - Added launch/orchestration contracts and a practical prototype sequence.

2. **Captured structured ledger for continuity**
   - Added codex ledger entry with glyph sequence, purpose, acceptance criteria, and verbatim user request.

## Active arc
The branch moves from abstract literature framing to an implementation-ready runtime blueprint. The story beat is a transition from “what is this field?” to “what do we build first on KUbuntu, and where does it sit in Miadi-Agent boundaries?”

## Why this matters next
With ECF defined, next commits can implement real adapters (`ecf-observe`, `ecf-classify`, `ecf-launch`) and connect them to `runtime/hermes-agent` without collapsing product concerns into runtime internals.
