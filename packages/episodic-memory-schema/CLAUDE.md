# @miadi/episodic-memory-schema

Types and JSON Schema for episodic memory — one session = one episode, fed back to Miadi world memory at session close by the Export Steward.

## How to Work Here

Episodic memory is the session-to-session continuity layer. When a Storyweaver session ends, the Export Steward extracts an episode object from this schema and writes it to world memory. The next session inherits what the previous one built. Keep the schema stable — downstream serialization depends on it.

## Memory Type Framing

| Memory Type | Storyweaver Analogue |
|-------------|----------------------|
| Episodic (events) | **This schema** — one session record |
| Semantic (facts) | Story Bible |
| Procedural (how-to) | Skills + agent rules |

## Key Decisions

- `schema/` holds the JSON Schema — source of truth for validation
- `src/` holds TypeScript types (currently hand-written, future: generate from schema)
- `examples/` — reference episode objects for testing and documentation
- Schema changes must be backward-compatible or versioned

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Editing TypeScript types without updating JSON Schema | Schema is source of truth — types follow schema |
| Breaking required fields | Check all consumers before removing required props |
