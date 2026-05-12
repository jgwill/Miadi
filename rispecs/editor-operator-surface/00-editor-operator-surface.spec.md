# Editor Operator Surface

**Framework**: RISE v1.0
**Status**: Concept
**Scope**: Technology-neutral contract for how an agent session is operated from within an editor environment
**Tracking**: `jgwill/Miadi#250`, `jgwill/Miadi#299`

---

## Desired Outcome

Miadi-Agent can be launched, observed, and steered from within any editor that can host a session-aware operator panel — without coupling that surface to a specific editor, extension host, or transport implementation.

---

## Core Concepts

### Operator panel
A persistent UI surface inside the editor where the human sees agent output, sends prompts, and reviews permission requests. Not a chat window — an operator surface with session context.

### Session preset
Miadi's context layer injected before a session starts: workspace root, issue/spec anchors, config profile, artifact paths. The preset makes a raw agent session meaningful inside a specific project.

### Session transport
The protocol over which the editor and the agent runtime exchange messages. Currently ACP (stdio JSON-RPC 2.0). The surface spec does not mandate this — it specifies the capabilities the transport must support.

### Required transport capabilities
- session create / session load
- prompt send
- streamed update receive (text, thoughts, tool calls, usage)
- permission request / response
- session cancel
- session id persistence across editor restarts

---

## Structural Tension

### Tension: Editor-native UX vs. provider-neutral runtime
- Deep editor integration (sidebar, inline annotations, file decorations) improves operator experience.
- It also binds the surface to a specific editor API, making cross-editor parity harder.

**Resolution**: define the operator surface as a capability contract, not as an editor API. Each editor implementation fulfills the contract in its own idiom.

---

## Technology-Specific Implementations

| Folder | Technology | Status |
|---|---|---|
| `hermes-vscode/` | VS Code extension (`hermes-vscode`) | Draft — hold |

New implementations go in sibling folders under this directory. Each one must document how it fulfills the transport capabilities listed above.

---

## Acceptance Criteria (concept level)

- Any implementation under this folder can be swapped without changing the ACP preset contract.
- The session preset is injected at the Miadi layer, not hardcoded inside the editor extension.
- Permission requests surface to the human in the editor; the agent does not self-approve.
- Session identity persists across editor restarts within the same workspace.
