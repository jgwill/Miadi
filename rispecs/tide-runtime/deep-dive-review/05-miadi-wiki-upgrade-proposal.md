# `/workspace/wikis/Miadi` Upgrade Proposal

## Wiki Stance

The current wiki says it is for explanation, orientation, and cross-linking. It should not receive full spec text. The right upgrade is a small set of compact pages that explain the new multi-domain and runtime-adapter concepts after the specs stabilize.

## Recommended Pages

### 1. `Multi-domain-Context-Layer.md`

Purpose: explain the operational context layer in human terms.

Suggested outline:

```markdown
# Multi-Domain Context Layer

The Multi-Domain Context Layer is the operational context surface that helps Miadi see multiple live development domains at once.

## What "domain" means here

A domain is a repository, workspace, project family, or platform instance with its own terminals, windows, branches, sessions, and desired outcomes.

This is different from Miadi's three-perspective interpretive model: Engineer, Ceremony, and Story Engine.

## What it does first

The first proof slice is terminal domain detection plus domain focus. It does not send commands or spawn terminals.

## Related pages

- [Miadi Rispecs and Context Layer](Miadi-Rispecs-and-Context-Layer.md)
- [Knowledge Layers](Knowledge-Layers.md)
- [A2A and IA2A Runtime Handoff](A2A-and-IA2A-Runtime-Handoff.md)
```

### 2. `Domains-and-Perspectives.md`

Purpose: prevent the terminology collision.

Suggested outline:

```markdown
# Domains and Perspectives

Miadi keeps two related ideas apart: domains and perspectives.

## Domains

Domains are real work environments: repositories, terminals, windows, branches, and running sessions.

## Perspectives

Perspectives are Miadi's Engineer, Ceremony, and Story Engine lenses.

## Why the distinction matters

The multi-domain context layer uses domains. Miadi-Code analysis uses perspectives. A good context state can carry both without merging them.
```

### 3. `A2A-and-IA2A-Runtime-Handoff.md`

Purpose: explain the relation between TypeScript A2A and Python IA2A without overclaiming.

Suggested outline:

```markdown
# A2A and IA2A Runtime Handoff

A2A is Miadi's agent-to-agent collaboration substrate. The TypeScript A2A foundation provides a Redis-backed message queue and tracing. IA2A is the current Python alpha receiver/adapter proof that demonstrates a concrete runtime handoff.

## Current distinction

- TypeScript A2A: broker, HTTP routes, trace logging, simulated demo flow.
- Python IA2A alpha: task request, ack, task result, handoff error, adapter-side reply correlation.

## Why it matters

Miadi-Agent needs a real runtime handoff, not only a simulated route. IA2A shows the shape of that handoff while the canonical A2A schemas are being stabilized.
```

### 4. `Domain-Context-State.md`

Purpose: concise schema explanation.

Suggested outline:

```markdown
# Domain Context State

`DomainContextState` is the proposed state shape for the multi-domain context layer.

It records a snapshot of domains, terminals, windows, branches, agent sessions, and approval proposals.

The state is observational by default. Mutating actions move through approval proposals.
```

## Recommended Edits to Existing Pages

### `Home.md`

Add links under "Start here":

```markdown
- [Multi-Domain Context Layer](Multi-domain-Context-Layer.md) - operational context across repositories, terminals, branches, windows, and sessions
- [Domains and Perspectives](Domains-and-Perspectives.md) - the distinction between workspace domains and Engineer/Ceremony/Story lenses
- [A2A and IA2A Runtime Handoff](A2A-and-IA2A-Runtime-Handoff.md) - how Miadi hands work to runtime adapters
```

### `Miadi-Rispecs-and-Context-Layer.md`

Add a short subsection:

```markdown
## Multi-domain context extension

The multi-domain context work extends the context-layer idea into live operational state: terminals, branches, windows, sessions, and approval proposals. It should be read as a Miadi-specific operational extension, not as a replacement for the AvaLangStack-derived `MiadiContextState`.
```

### `Knowledge-Layers.md`

Add one example row or sentence:

```markdown
`DomainContextState` belongs first in the spec layer; the wiki should explain it compactly after the schema stabilizes.
```

## Promotion Rule

Do not add these pages as raw dumps from `.mia/`. Promote only stable definitions:

- "domain"
- "perspective"
- "R1+R4 proof slice"
- "A2A vs IA2A"
- "`DomainContextState` as observed operational state"

## QMD Indexing Notes

QMD currently finds A2A/session-inheritance and Miadi wiki layer material. It did not find:

- `DomainContextState`
- Telegram walking resume as a canonical Miadi page
- IA2A adapter as wiki-level concept

After wiki updates, run the indexing/embed flow used for `/workspace/wikis/Miadi` so these become retrievable.
