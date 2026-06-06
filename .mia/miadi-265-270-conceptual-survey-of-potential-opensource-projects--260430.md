<img src="https://r2cdn.perplexity.ai/pplx-full-logo-primary-dark%402x.png" style="height:64px;margin-right:32px"/>

# conceptual survey of potential opensource projects that could help me manage multiple terminal by project (or would keep an index that I can register what I do for terminal that are opened and can say what I want todo and it would open.  Could be managed by an LLM agent that knows which terminal (or sets of terminal to bring up).  Keep that simple, could be conceptual survey (which means I dont necessarely fork what someone did but get inspired by but can be something that also exist already.).  You will also explore paid solution for me.

If there are academic researcher that are interested in this domain/areas (you help me describe what I am experimenting with their terms and definitions... you know that is at the infrastructure level that I need something.  I run in Ubuntu (KUbuntu if that helps... I am planning to migrate on a Mac Book (or some Mac computer) later on so that might also help you because if something amazing exist on mac, it might makes it what I need to decide...

This is a rich topic. Here is your survey, organized from foundations to frontier, with academic framing at the end.

***

## What You're Actually Describing

In academic HCI and software engineering terms, what you're building toward is a **proactive workspace** with **context-aware environment orchestration**. The 2025 FSE paper from UBC calls it *"environment-wide context management"*  — the idea that a developer's shell, editor, and browser should share observable context so that tooling can reconstruct or pre-load task environments without manual navigation. Your goal — an indexed registry of terminal sets that an LLM agent can instantiate on intent — sits precisely at this intersection.[^1]

The formal vocabulary: **session persistence**, **workspace contextualization**, **task-resumption scaffolding**, and (if agent-driven) **agentic environment orchestration**.

***

## Foundation Layer — Terminal Multiplexers

These are your runtime primitives. Everything above is built on one of these.

- **tmux** — the veteran; sessions → windows → panes hierarchy; scriptable via `send-keys`; persists across disconnects; the substrate for most automated setups[^2]
- **Zellij** — modern Rust rewrite; layout files (YAML/KDL) are first-class; floating panes (pinned overlays); plugin system in WASM; layout-as-config is its key feature for your use case[^3]
- **screen** — legacy; ignore it unless you're on very old servers

For KUbuntu today, tmux is universally available. Zellij's layout-file model is conceptually closer to what you want to build on, since a layout becomes a *declarative project specification*.

***

## Session Management Layer — Existing OSS

These are the "index + restore" tools you described:


| Tool | Language | What it does | Key idea |
| :-- | :-- | :-- | :-- |
| **tmuxinator** | Ruby | YAML per project; `mux start myproject` opens the whole session | Declarative session spec [^4] |
| **tmuxp** | Python | Similar to tmuxinator; JSON/YAML configs; scriptable | Better for Python toolchains [^5] |
| **tmux-resurrect** | Bash | Saves and restores full tmux state across reboots | Session immortality [^6] |
| **tmux-zoxide-session** | Shell | Fuzzy-finds project dirs via `zoxide` frequency score; creates session if absent | Dir-frequency as project index [^7] |
| **sesh** (ThePrimeagen-style) | Go/Shell | `fzf` into a project dir → session created or re-attached; zero config | Minimal, fast [^8] |

The **tmux + zoxide + fzf** combo is the current community sweet spot for KUbuntu. You type a fragment of what you want, it fuzzy-matches your most-visited project dirs, and attaches or creates the session. This is already close to "say what you want → it opens" — without the LLM layer.[^9]

***

## LLM Agent Layer — Where Your Idea Lives

A few projects have started wiring an LLM into session orchestration:

- **[agent-deck](https://github.com)** — tmux-based TUI specifically for managing multiple Claude Code sessions across projects simultaneously; each session is an agent[^10]
- **Zellij + Claude Code sub-agents** — documented pattern where Zellij layouts are spawned per sub-agent, with a slash-command interface to the Claude Code CLI[^11]
- **[Termdock](https://www.termdock.com)** — a paid GUI terminal app (2026) built specifically for multi-agent AI workflows; drag-resize panes, Git status synced across all open terminals in a workspace, AST code analysis; currently Mac-first[^12]

Your conceptual design — *"tell the agent what you want to work on, it opens the right terminal set"* — is what **Warp's Agent Mode** approximates with its `Workflows` + MCP integration. You describe a task in natural language, it resolves to a named workflow and executes it. Warp has full KUbuntu support today and is the most mature paid option for this.[^13][^14][^15]

***

## Paid Solutions Worth Knowing

| Product | Platform | What it gives you | Price |
| :-- | :-- | :-- | :-- |
| **[Warp](https://www.warp.dev)** | Linux ✅ + Mac ✅ | AI command generation, Workflows (named runbooks), Drive (shared command library), Agent Mode with MCP | Free tier; Teams plan ~\$18/user/mo [^14] |
| **[Termdock](https://www.termdock.com)** | Mac (GUI-native) | Drag-resize multi-agent panes, Git-sync workspace awareness, AI integration | Paid; pricing not public [^12] |
| **[Wezterm](https://wezfuture.org)** + custom Lua | Linux + Mac | Scriptable in Lua, workspace concept built-in, programmable session restore | Free/OSS; you write the agent layer |

**For your Mac migration consideration:** Termdock is the most compelling Mac-specific option — its workspace-level Git awareness and purpose-built multi-agent pane management is exactly the infrastructure problem you're solving. It would strongly inform what you build or what makes you decide to buy.[^12]

***

## Conceptual Architecture — What You Could Build

Since you're exploring inspiration-not-fork, here is the minimal viable design:

1. **Registry layer** — a YAML/TOML file (or SQLite) mapping project names → Zellij/tmux layout files + metadata (purpose, last opened, status)
2. **Intent resolver** — LLM call (local Ollama or API) that maps a natural language intent to a registry entry: *"work on the ceremony protocol MCP"* → `ceremony-protocol` layout
```
3. **Launcher** — shell script or Python that calls `tmuxinator start <project>` or `zellij --layout <file>` based on resolver output
```

4. **Index updater** — hook on tmux session create/destroy that logs activity back to the registry

The FSE 2025 paper from UBC describes *context producers* (shell, IDE, browser) publishing to a shared context bus  — that's the academic version of your index updater. Their prototype is called **Helm** and is worth reading if you want peer-reviewed framing for a write-up or patent claim.[^1]

***

## Academic Research Anchors

If you want to situate this work in the literature, the relevant HCI/SE areas are:

- **Proactive workspaces** — Bradley et al., FSE 2025, UBC: *"Enabling Scalable Proactive Workspaces with Environment-Wide Context Management"*[^1]
- **Task resumption and fragmentation** — Iqbal \& Bailey (2006-2010) on interruption cost; the foundational work on why re-opening a context is expensive
- **CodeRibbon** (Klein et al., ICSME 2021) — workspace navigation in IDEs; the "ribbon interface" for grouped code contexts; directly analogous at the editor level[^16]
- **Workspace contextualization** in agentic systems — the 2024 arXiv paper on context-adaptive AI systems  uses your exact framing at the agent infrastructure level[^17]

Your experiment is best described as: *an intent-driven, LLM-mediated workspace orchestration system with a declarative project registry and context-aware session reconstruction* — sitting at the intersection of proactive workspaces, agentic development environments, and task-resumption infrastructure.
<span style="display:none">[^18][^19][^20][^21][^22][^23][^24][^25][^26][^27][^28][^29][^30]</span>

<div align="center">⁂</div>

[^1]: https://www.cs.ubc.ca/~rtholmes/papers/fse_2025_bradley.pdf

[^2]: https://linuxblog.io/tmux-the-complete-guide-to-terminal-multiplexing-on-linux/

[^3]: https://github.com/zellij-org/zellij

[^4]: https://github.com/tmuxinator/tmuxinator

[^5]: https://news.ycombinator.com/item?id=13936792

[^6]: https://github.com/tmux-plugins/tmux-resurrect

[^7]: https://github.com/jeffnguyen695/tmux-zoxide-session

[^8]: https://www.reddit.com/r/tmux/comments/1ch9tqp/primeagen_tmux_session_management/

[^9]: https://www.reddit.com/r/neovim/comments/1bempth/neovim_project_management_with_tmux_zoxide_fzf/

[^10]: https://www.reddit.com/r/ClaudeCode/comments/1nqaira/terminal_manager_how_are_you_handling_multiple/

[^11]: https://www.linkedin.com/pulse/beyond-claude-vibe-coding-zellij-terminal-pane-sub-agent-reuben-j2c1f

[^12]: https://www.termdock.com/en/blog/terminal-multiplexing-tmux-termdock-zellij

[^13]: https://www.deployhq.com/guides/warp

[^14]: https://www.warp.dev/mac-terminal

[^15]: https://daily.dev/blog/warp-a-new-ai-based-terminal-you-should-try-out

[^16]: https://austinhenley.com/pubs/Klein2021ICSME_CodeRibbon.pdf

[^17]: https://arxiv.org/html/2401.13643v1

[^18]: https://karandeepsingh.ca/posts/mastering-tmux-go-session-manager/

[^19]: https://www.tomshardware.com/software/linux/heres-how-i-multi-task-in-the-linux-terminal-with-tmux

[^20]: https://zolmok.org/tmux-multiple-projects-sessions/

[^21]: https://dev.to/_d7eb1c1703182e3ce1782/the-complete-guide-to-developer-productivity-tools-in-2026-165b

[^22]: https://dev.to/dizzyspi/the-argument-for-terminal-multiplexers-2g39

[^23]: https://blog.research-dock.com/blog/Best tools for managing academic projects in 2025

[^24]: https://simondosda.github.io/posts/2021-05-03-tmux.html

[^25]: https://github.com/rockorager/prise

[^26]: https://www.reddit.com/r/NixOS/comments/1dvbmn4/terminal_multiplexers_tmux_vs_zellij_vs/

[^27]: https://www.youtube.com/watch?v=fcygG-qHJC4

[^28]: https://www.amazon.science/blog/the-role-of-context-in-redefining-human-computer-interaction

[^29]: https://stackoverflow.com/questions/16752088/how-to-save-tmux-session-to-tmuxinator-project

[^30]: https://www.youtube.com/watch?v=kMg0yyd0O1M

