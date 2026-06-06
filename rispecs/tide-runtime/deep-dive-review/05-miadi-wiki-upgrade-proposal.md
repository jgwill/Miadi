# `/workspace/wikis/Miadi` Upgrade Proposal

## Wiki Stance

The current wiki says it is for explanation, orientation, and cross-linking. It should not receive full spec text. The right upgrade is a small set of compact pages that explain the new multiverse and runtime-adapter concepts after the specs stabilize.

## Recommended Pages

### 1. `Multiverse-Context-Layer.md`

Purpose: explain the operational context layer in human terms.

Suggested outline:

```markdown
# Multiverse Context Layer

The Multiverse Context Layer is the operational context surface that helps Miadi see multiple live development universes at once.

## What "universe" means here

An operational universe is a repository, workspace, project family, or platform instance with its own terminals, windows, branches, sessions, and desired outcomes.

This is different from Miadi's three-universe interpretive model: Engineer, Ceremony, and Story Engine.

## What it does first

The first proof slice is terminal universe detection plus universe focus. It does not send commands or spawn terminals.

## Related pages

- [Miadi Rispecs and Context Layer](Miadi-Rispecs-and-Context-Layer.md)
- [Knowledge Layers](Knowledge-Layers.md)
- [A2A and IA2A Runtime Handoff](A2A-and-IA2A-Runtime-Handoff.md)
```

### 2. `Operational-and-Interpretive-Universes.md`

Purpose: prevent the terminology collision.

Suggested outline:

```markdown
# Operational and Interpretive Universes

Miadi uses "universe" in two related but distinct ways.

## Operational universes

Operational universes are real work environments: repositories, terminals, windows, branches, and running sessions.

## Interpretive universes

Interpretive universes are Miadi's Engineer, Ceremony, and Story Engine lenses.

## Why the distinction matters

The multiverse context layer uses operational universes. Miadi-Code analysis uses interpretive universes. A good context state can carry both without merging them.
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

### 4. `Universe-Context-State.md`

Purpose: concise schema explanation.

Suggested outline:

```markdown
# Universe Context State

`UniverseContextState` is the proposed state shape for the multiverse context layer.

It records a snapshot of operational universes, terminals, windows, branches, agent sessions, and approval proposals.

The state is observational by default. Mutating actions move through approval proposals.
```

## Recommended Edits to Existing Pages

### `Home.md`

Add links under "Start here":

```markdown
- [Multiverse Context Layer](Multiverse-Context-Layer.md) - operational context across repositories, terminals, branches, windows, and sessions
- [Operational and Interpretive Universes](Operational-and-Interpretive-Universes.md) - the distinction between workspace universes and Engineer/Ceremony/Story lenses
- [A2A and IA2A Runtime Handoff](A2A-and-IA2A-Runtime-Handoff.md) - how Miadi hands work to runtime adapters
```

### `Miadi-Rispecs-and-Context-Layer.md`

Add a short subsection:

```markdown
## Multiverse context extension

The multiverse context work extends the context-layer idea into live operational state: terminals, branches, windows, sessions, and approval proposals. It should be read as a Miadi-specific operational extension, not as a replacement for the AvaLangStack-derived `MiadiContextState`.
```

### `Knowledge-Layers.md`

Add one example row or sentence:

```markdown
`UniverseContextState` belongs first in the spec layer; the wiki should explain it compactly after the schema stabilizes.
```

## Promotion Rule

Do not add these pages as raw dumps from `.mia/`. Promote only stable definitions:

- "operational universe"
- "interpretive universe"
- "R1+R4 proof slice"
- "A2A vs IA2A"
- "`UniverseContextState` as observed operational state"

## QMD Indexing Notes

QMD currently finds A2A/session-inheritance and Miadi wiki layer material. It did not find:

- `UniverseContextState`
- Telegram walking resume as a canonical Miadi page
- IA2A adapter as wiki-level concept

After wiki updates, run the indexing/embed flow used for `/workspace/wikis/Miadi` so these become retrievable.
