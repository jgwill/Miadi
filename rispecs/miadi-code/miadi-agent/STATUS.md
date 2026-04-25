# Miadi-Agent Runtime STATUS

**Version**: 1.0  
**Status**: 📝 Specified

---

## Summary

Miadi-Agent is the forked Hermes-agent runtime boundary intended to live under the Miadi service ecosystem as `./runtime/hermes-agent`.

## What is defined

- Purpose: agentic runtime for the Miadi service boundary
- Baseline: capability parity with Miadi-Code
- Shape: thin adapter + replaceable runtime boundary
- Relationship: successor to the older “intelligent agent” idea
- A2A runtime interpretation: specified under `./a2a/` as the delegation and continuation contract

## What is not yet built

- checkout / fork wiring
- service launcher
- runtime API contract
- delegation orchestration
- parity validation against Miadi-Code

## Next step

Implement the sandbox clone and define the launch contract for the runtime boundary.
