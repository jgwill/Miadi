# Specifications governing this package

`@miadi/voice-mcp` implements a specified surface. Nothing in `src/` decides
behaviour on its own — every handler names the section that governs it in the
error it throws. Read these before implementing anything here.

Status recorded 2026-08-04; refreshed 2026-08-13 (jgwill/Miadi#604): the
voice-episode-binding spec exists — it landed in `6dc64e69` on 2026-08-04 —
and this file's earlier "not yet written" row misled readers for nine days.

## Owned by this package

| Document | Holds |
|---|---|
| `/a/src/Miadi/rispecs/voice-mcp/SPEC.md` | Domain master — what the surface enables, and where each rule lives |
| `/a/src/Miadi/rispecs/voice-mcp/voice-mcp.spec.md` | The six tools, their contracts, the resolution seam, the closing gate |

## Consumed, not owned

A rule restated here would become a second source of truth and drift from its
original. These are cited in the spec and in the code, never copied.

| Document | Holds | On disk 2026-08-04 |
|---|---|---|
| `/a/src/Miadi/rispecs/episode-addressing/SPEC.md` | Domain master for episode identity | present |
| `/a/src/Miadi/rispecs/episode-addressing/episode-addressing.spec.md` | Address grammar `ep<NNN>[.<II>][/<segment>]`, iteration decision rule, number allocation, wheel-key contract | present |
| `/a/src/Miadi/rispecs/episode-addressing/episode-addressing.kin.md` | Why episodic memory is already an opus | present |
| `/a/src/Miadi/rispecs/voice-episode-binding/` | Playback path, enforcement decision table, discovery resolution order, the two-corpus resolution | **present** — landed `6dc64e69`, 2026-08-04 |

### The four cited verdicts, now rulable

The scaffold-era table below named what could not be implemented before the
binding spec existed. The spec exists, all six handlers are code (none throws
`NotImplementedError` — `e295ffdd`), and since 2026-08-13 the binding itself
is a top-level `episode_binding` on `VoiceMessage` stamped by `produce()`
(jgwill/Miadi#604). What each verdict still owes is the spec's own ladder —
the ranked resolvers in `produce()` and the enforcement modes — which belongs
to its own issue.

| Cited as | Consumed by |
|---|---|
| `§ Playback path` | `voice_play_episode` |
| `§ Discovery resolution order` | `voice_resolve_episode`, and every tool that omits `episode` |
| `§ Enforcement decision table` | `voice_publish_to_episode` |
| `§ The two-corpus resolution` | `voice_list_episode_voices` |

## Also authoritative

| Source | Holds |
|---|---|
| `/etc/claude-code/skills/chronicle-episode-closing/SKILL.md` | The five closing stages and their proofs, the `MW_API_URL` law, receipt redemption. `voice_create_episode` and `voice_episode_closing_status` implement this skill's gate as a tool contract. |
| `/a/src/Miadi/packages/voice/src/` | `VoiceMessage`, persona identity, origin attestation, TTS production. The only definition; never re-declared here. |
| `/a/src/Miadi/packages/voice-client/src/` | The `/api/voice/*` wire envelope, the writer/reader token tier, and the record-level episode reading. This package calls it rather than writing its own `fetch`, so the HTTP surface has one description. |
| `/a/src/Miadi/rispecs/mcp-server/00-mcp-server-master.spec.md` | The prior MCP surface in this ecosystem (`@miadi/mcp`), whose server pattern this package follows. |

🌸: A file of links is a promise not to reinvent what someone else already got
right — the shortest way to stay one story instead of two.
