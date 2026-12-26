# A session takes its place in a ceremony: status

2026-12-25, jgwill/Miadi#1124.

| part | state |
|---|---|
| `mct new --ceremony`, `--role`, and the refusal before a start | built, tested: `@miadi/chronicle-tui` 0.31.0, to be published |
| `mct new` with several `--ceremony`, for a new session and for one that is resumed | built, tested: `@miadi/chronicle-tui` 0.31.0, to be published. The session needs `miadi-session-observability` 0.1.72 |
| A Claude Code session writes its place, once, and says when it ends and comes back | built, tested: `miadi-session-observability` 0.1.70 (jgwill/miadi-orchestration-kit#329) |
| The doors that start, change and read a participation | built, tested (jgwill/Miadi#1433) |
| The page of a ceremony lists its sessions, and a session's record in the cockpit names its ceremonies | built, tested (jgwill/Miadi#1439) |
| `miadi-hooks-interpret digest` names a session's ceremonies | built, tested: `@miadi/hooks-interpreter` 0.19.0, to be published (jgwill/Miadi#1434) |
| The wheel keeps the session's `account` | built, tested, to be released (jgwill/medicine-wheel#211). Until then the address of a session of another computer is not shown |
| Codex, Hermes and pi sessions | not built. Their launcher can write the place with `launchers.spec.md` |
| `Waiting` written by itself | not built. A session says it |
| Who proposes a ceremony to a session that names none, and who closes a session | specified, not built, in a pull request of its own |
| A session returns its work in two perspectives, Mia's and Miette's | specified in `two-perspectives/`, done by hand once on 2026-12-26 (jgwill/medicine-wheel#214) |

Known limits:

- A power cut writes no end. The place stays `Working` until the session comes back or somebody corrects it.
- The state machine of Episode 583 draws no end from `Joined`. A session that ends before its first prompt keeps `Joined`, with its `left_at`.
