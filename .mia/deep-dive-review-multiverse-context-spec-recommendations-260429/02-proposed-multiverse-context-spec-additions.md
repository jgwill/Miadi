# Proposed Additions for `.mia/multiverse-context-spec.md`

The following sections are intended as patch-ready material. They preserve the current draft direction while making the first implementation slice concrete.

## Terminology Addition

Add after `## 2. Goal`:

```markdown
## 2.1 Terminology

This spec uses **universe** in the operational sense: a named development environment such as a repository, workspace, project family, or platform instance with its own terminals, branches, windows, sessions, and desired outcomes.

This is distinct from Miadi's existing **three-universe** interpretive model:

- Engineer
- Ceremony
- Story Engine

When both meanings appear together, this spec uses:

- `OperationalUniverse` for repo/workspace/project environments
- `ThreeUniverseState` for Engineer/Ceremony/Story analysis
- `UniverseContextState` for the observable operational state described here
```

## Creative Advancement Scenarios

Add after `## 4. Core Requirements`:

```markdown
## 4.1 Creative Advancement Scenarios

### Scenario A: Observer Mode Context Surfacing

**Desired Outcome**: William can ask "what is alive in the aureon universe?" and receive a current, grouped view of terminals, branches, active agents, recent commands, and open work without manually walking through windows.

**Current Reality**: The context exists in terminal panes and editor/browser windows, but it is not addressable as one state object.

**Natural Progression**:
1. The daemon observes terminals and windows continuously.
2. Each terminal receives a best-effort `universeId` with confidence and detection signals.
3. The side agent reads `UniverseContextState` and summarizes the named universe.
4. The human acts manually from the surfaced context.

**Resolution**: Observer mode becomes useful before command execution exists.

### Scenario B: Universe Focus as the First Proof Slice

**Desired Outcome**: William can say "focus aureon" and the system activates the terminals/windows belonging to that named universe.

**Current Reality**: Universe membership is manually inferred from paths, branches, panes, and window names.

**Natural Progression**:
1. R1 computes universe membership from cwd, git remote, env vars, tmux/window names, and configured aliases.
2. R4 exposes `focusUniverse(universeId)` as a local UI focus action.
3. Ambiguous terminals are excluded unless explicitly selected.
4. No shell command is sent in this slice.

**Resolution**: The system proves immediate value with detection plus focus, while preserving safety.

### Scenario C: Walking Resume

**Desired Outcome**: While away from the desk, William can resume a named session and prepare the work state he wants to return to.

**Current Reality**: Session continuity exists in fragments through saved sessions, A2A inheritance concepts, and newsessionuuid hooks, but the walking front-end is not yet a proved Telegram implementation.

**Natural Progression**:
1. The remote front-end sends `/resume <session-name>` to the same session store used by desktop.
2. The context engine attaches the latest `UniverseContextState` snapshot and pending proposals.
3. The agent drafts focus/spawn/send proposals without executing them unless active-controller approval is available.
4. On return to the desk, the desktop approval UI shows prepared actions.

**Resolution**: Walking mode becomes continuity and preparation first, execution second.

### Scenario D: Approval-Gated Active Controller

**Desired Outcome**: The agent can prepare terminal focus, command sends, or new terminal spawns, while William keeps final authority over side effects.

**Current Reality**: The current draft says approval is required, but the proposal contract is not typed.

**Natural Progression**:
1. The agent emits an `ApprovalProposal`.
2. The UI shows target universe, terminals, command/prompt, risk class, and expiry.
3. William approves, edits, rejects, or postpones.
4. Approved actions execute and emit trace events.

**Resolution**: Active control becomes inspectable and reversible at the proposal layer.
```

## First Proof Slice: R1 + R4

Replace the current suggested next step about R1+R4 with:

```markdown
## 7.1 First Proof Slice: R1 + R4

The first implementation proof is **universe detection plus universe focus**.

### Scope

Included:

- terminal inventory
- universe detection from cwd, git remote, env vars, tmux/session/window title
- confidence and ambiguity reporting
- grouping terminals by `universeId`
- `focusUniverse(universeId)` for local terminal/window focus
- read-only desktop query surface

Excluded:

- command sending
- terminal spawning
- browser content capture
- Telegram/walking remote execution
- autonomous runtime delegation

### Acceptance Criteria

- The daemon lists all visible terminals with stable terminal IDs.
- At least three configured universes are detected from real terminal state.
- Each terminal includes `universeId`, `confidence`, and `signals`.
- Ambiguous terminals remain visible but are not auto-focused by default.
- A named universe can be focused without sending shell input.
- Mode switching between observer and active-controller does not discard context state.
- The proof emits trace logs for `context.detect`, `context.focus.requested`, and `context.focus.completed`.
```

## Proposed State Contract

Add under architecture or create a new `## 5.1 State Contract`:

```typescript
type OperationalUniverseStatus =
  | "active"
  | "idle"
  | "ambiguous"
  | "archived";

type DetectionState =
  | "confirmed"
  | "inferred"
  | "ambiguous"
  | "unknown";

interface UniverseContextState {
  schemaVersion: "universe-context-state.v1";
  snapshotId: string;
  capturedAt: string;
  hostId: string;
  activeUniverseId?: string;
  universes: OperationalUniverse[];
  terminals: TerminalContext[];
  windows: WindowContext[];
  branches: BranchContext[];
  sessions: AgentSessionContext[];
  proposals: ApprovalProposal[];
  sourceRefs: SourceRef[];
}

interface OperationalUniverse {
  id: string;
  displayName: string;
  rootPaths: string[];
  repoRemotes: string[];
  status: OperationalUniverseStatus;
  desiredOutcomeRefs: string[];
  relatedUniverseIds: string[];
}

interface TerminalContext {
  id: string;
  universeId?: string;
  detectionState: DetectionState;
  confidence: number;
  signals: DetectionSignal[];
  cwd?: string;
  gitRemote?: string;
  gitBranch?: string;
  tty?: string;
  pid?: number;
  title?: string;
  recentCommandRefs: SourceRef[];
  recentOutputRefs: SourceRef[];
}

interface WindowContext {
  id: string;
  kind: "terminal" | "editor" | "browser" | "other";
  title?: string;
  universeId?: string;
  terminalIds?: string[];
  activeFileRefs?: SourceRef[];
}

interface BranchContext {
  repoPath: string;
  remote?: string;
  branch: string;
  headSha?: string;
  dirty?: boolean;
  universeId?: string;
}

interface AgentSessionContext {
  sessionId: string;
  runtime: "claude-code" | "codex" | "miadi-agent" | "hermes-agent" | "other";
  universeId?: string;
  terminalId?: string;
  status: "running" | "paused" | "completed" | "unknown";
  continuationRef?: SourceRef;
}

interface DetectionSignal {
  source: "cwd" | "git_remote" | "env" | "tmux" | "window_title" | "manual";
  value: string;
  confidence: number;
}

interface SourceRef {
  kind: "inline" | "file" | "redis" | "qmd" | "trace" | "artifact";
  uri?: string;
  sha256?: string;
  summary?: string;
}
```

## Mode Semantics

Add under R3:

```markdown
Observer mode is read-only for shell/process/file side effects, but may perform local UI focus. Active-controller mode is required for command sending, terminal spawning, file writes, runtime task delegation, or any operation that mutates external state.

Action classes:

| Class | Examples | Observer | Active controller |
| --- | --- | --- | --- |
| `observe` | read terminal metadata, summarize context | allowed | allowed |
| `focus` | activate existing terminal/window group | allowed | allowed |
| `prepare` | draft command, create proposal | allowed | allowed |
| `execute` | send command, spawn terminal, delegate task | blocked | approval-gated |
```

## Approval Proposal Contract

Add under R5:

```typescript
interface ApprovalProposal {
  schemaVersion: "approval-proposal.v1";
  proposalId: string;
  createdAt: string;
  expiresAt?: string;
  modeRequired: "active-controller";
  actionType:
    | "focus_universe"
    | "send_terminal_input"
    | "spawn_terminal"
    | "delegate_runtime_task";
  universeId?: string;
  targetTerminalIds?: string[];
  commandPreview?: string;
  promptPreview?: string;
  riskClass: "low" | "medium" | "high";
  rationale: string;
  editableFields: string[];
  traceId?: string;
  status: "pending" | "approved" | "edited" | "rejected" | "expired" | "executed";
}
```

## Architecture Note

Add to Open Questions or Architecture:

```markdown
The multiverse context engine should integrate with A2A/IA2A only after R1+R4 is proven. A2A is the correct continuation/delegation surface, but terminal detection and local focus do not require runtime handoff.
```
