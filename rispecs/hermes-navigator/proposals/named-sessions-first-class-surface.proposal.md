# Named sessions as first-class surface — issue draft

> Draft body for a new GitHub issue on `jgwill/Miadi`. Not yet filed.
> Source: sub-agent analysis on 2026-05-12; surveyed tmux, screen, zellij,
> dtach/abduco, mosh, Eternal Terminal, tmate, ttyd, asciinema, VS Code
> Live Share terminal, Warp/Wave/Hyper, `claude --resume`, Termius/Blink.

---

**Title:** Hermes Navigator: named sessions as first-class surface — tmux-style attach, simultaneous multi-attach, location-agnostic reach

## Context

The Hermes Navigator spec at `rispecs/hermes-navigator/00-hermes-navigator-v1.spec.md` already mentions named sessions and cross-channel continuity, but the *defining* properties live as implicit subtext. The operational scaffolding around it — ECF (jgwill/Miadi#279), daemon install (jgwill/Miadi#290), overlay reads (jgwill/Miadi#291), universe mapping (jgwill/Miadi#292), polling cost (jgwill/Miadi#293), workspace registry (jgwill/Miadi#294), Terminator-first proof slice (jgwill/Miadi#300) — has been built without the four shaping properties being named in one place. They need to be central, not inferred.

## Desired State

I type `attach ava-260512` from any terminal — the one I just opened on my phone in a cafe, or a fresh pane on the workstation where 120 other panes are already running — and the same session answers. I never hunt for the original window. The session is a *name*, not a coordinate.

I type a character on my phone and the desktop terminal shows that character in the same instant. The agent running inside the session — claude-code, mid-thought — emits a token, and both screens render it. Same session, two windows on the same river.

A claude-code run that takes forty minutes survives me closing the laptop, walking to dinner, reopening on the phone, watching it finish, then reattaching from the workstation in the morning. The session outlives every client; clients are how I *visit* it.

`new -s <name>` and `attach <name>` are the only verbs I need to know.

## Action Steps

1. Promote the four properties (tmux-style named verbs, simultaneous multi-attach with live mirroring, location-agnostic attach, agent-process durability) to a top-level section in `rispecs/hermes-navigator/00-hermes-navigator-v1.spec.md` titled **Session Surface Properties**, each property numbered and stated in user-felt language.
2. Add an **Architecture: Named Session Runtime** section specifying: dedicated tmux server on `~/.hermes/hermes.sock`; `~/.hermes/sessions.db` registry; `hermes attach <name>` thin wrapper; ttyd + auth proxy for phone/Telegram; agent runs *inside* the tmux session.
3. Cross-reference the operational issues: ECF (jgwill/Miadi#279) owns the daemon lifecycle, jgwill/Miadi#290 installs it, jgwill/Miadi#291 lets the overlay read from it, jgwill/Miadi#294 holds the workspace→session mapping, jgwill/Miadi#300 is where the Terminator proof slice tests properties (1) and (3) end-to-end.
4. Spec the auth model: short-lived HMAC-signed attach URLs with `ro|rw` scope, issued via Telegram control commands; document the trust boundary explicitly.
5. Add a **Prior Art** appendix noting tmate as the closest existing equivalent, tmux+mosh+ttyd as the self-hosted assembly, and why claude-code must run *inside* the session rather than as a sibling.
6. Re-evaluate the polling-cost work (jgwill/Miadi#293) and universe mapping (jgwill/Miadi#292) against the new property set — both should derive their requirements from the four properties, not the other way around.

## Structural Tension

**Current reality:** Hermes Navigator's name-and-attach behavior is described as continuity *features*, scattered across docs, with the operational issues racing ahead of the conceptual frame. The properties that make the system feel like one river are inferred, not declared.

**Desired outcome:** The four properties are the spec's spine. Every operational issue resolves to one of them. A new contributor reading `00-hermes-navigator-v1.spec.md` understands in five minutes that this is tmux-attach reimagined for many devices and long-running agents.

The tension between these states resolves by editing the spec to make the properties first-class and threading the existing operational issues through them.

## Related

- jgwill/Miadi#279 — ECF (daemon lifecycle that owns the tmux server)
- jgwill/Miadi#290 — daemon install (boots the named-session runtime)
- jgwill/Miadi#291 — overlay reads daemon (consumes the session registry)
- jgwill/Miadi#292 — universe mapping (must derive from property 3)
- jgwill/Miadi#293 — polling cost (must derive from properties 2 and 4)
- jgwill/Miadi#294 — workspace registry (the `sessions.db` adjacent layer)
- jgwill/Miadi#300 — Terminator-first proof slice (validates 1 and 3 first)
- `rispecs/hermes-navigator/00-hermes-navigator-v1.spec.md` — target of this edit

---

## Architecture sketch (from research)

**Workstation runtime.** Dedicated long-lived **tmux server** on `~/.hermes/hermes.sock`. Every named session is a tmux session on that socket. The 120-pane workstation tmux stays untouched; Hermes lives on its own socket.

**State.** `~/.hermes/sessions.db` (SQLite) is canonical: `{name, tmux_target, created_at, owner, last_attached, agent_pid, agent_kind}`. Telegram, ttyd, CLI all resolve name → target through the DB.

**Multi-device attach.**
- Local: `hermes attach <name>` execs `tmux -S hermes.sock attach -t <name>`.
- Phone/Telegram: ttyd fronted by auth proxy; Telegram issues a one-time HMAC-signed URL; the URL is the attach handshake.

**Agent placement.** Claude-code runs **inside** the named tmux session as the foreground process. Detach/reattach and second-client observation are free. Sibling-process design would re-introduce the "where is the original window?" problem.

**Trust.** Short-lived HMAC-signed attach URLs over `{session_name, expiry, scope=ro|rw}`. Two scopes — read-only mirror vs. read-write input. Tmux socket stays Unix-permission-locked.

## Prior art — what each tool delivers

| Tool | Named (1) | Multi-attach live (2) | Location-agnostic (3) | Agent durability (4) |
|---|---|---|---|---|
| tmux | ✓ | ✓ (same host) | ✓ (same host) | ✓ |
| screen `-x` | ✓ | ✓ (same host) | ✓ (same host) | ✓ |
| zellij | ✓ | partial (multiplayer experimental) | ✓ (same host) | ✓ |
| dtach / abduco | partial | — | — | ✓ |
| mosh | — | — | ✓ (roaming) | — |
| Eternal Terminal | — | — | ✓ | — |
| **tmate** | ✓ | ✓ **across devices** | ✓ **across devices** | ✓ |
| ttyd / gotty / wetty | — (pair with tmux) | inherits | inherits | inherits |
| asciinema | — | observe-only | — | — |
| VS Code Live Share | scoped to collab | ✓ | ✓ | partial |
| Warp / Wave | metadata sync | — | — | — |
| `claude --resume` | conversation only | — | — | logical only |
| Termius / Blink | client-side | needs server | inherits | needs server |

**Conclusion:** tmate is closest to all four. Hermes Navigator is the self-hosted, auth-aware, agent-aware equivalent.
