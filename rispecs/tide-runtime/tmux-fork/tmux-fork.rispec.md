# tmux from our own fork

The tmux a Miadi host runs is built from a fork we hold, so tide can ask tmux for facts it now infers, and each change can be offered upstream.

**Status:** stub, 2026-12-20. The intention is recorded. Nothing is built and no fork exists.
**Issue:** jgwill/Miadi#1320
**Parent:** `../15-agent-continuity.spec.md`, `../returning-tide/SPEC.md`
**RISE:** 2.5.1. Specification and kin in one file. The drawings come with the full specification.

## 1. Reverse-engineer: what exists

### The tmux package

- `miadi-tmux` 3.7c-4 is built by the kit from the upstream 3.7c tarball (`packages/miadi/deb/prep/miadi-tmux.sh` in jgwill/miadi-orchestration-kit).
- It carries two patch files, `prep/patches/tmux-3.7c/`:
  - `0001-session-names-with-colons`: `tmux attach -t circle:1791110394383:jj1ql8` finds the session of that name.
  - `0002-refuse-kill-server-from-its-own-pane`: written after an agent's test ended the live server on 2026-11-05, with 120 panes and 69 running agents.
- Upstream is at 3.8a (2026-12-09). Both patches apply to it in a dry run. Neither was built there.

### The fork we already run

`runtime/plannotator-tui` is a submodule on `miadisabelle/mia-plannotator-tui`, with `update = none` and `runtime/plannotator-tui.miadi-pin` beside it. The package `miadi-tide` is built from the pinned commit. A fix made there is used at once and offered upstream.

### What tide works out for itself

| what tide needs to know | how it finds out today | seen in |
|---|---|---|
| the shell waits at its prompt | `/proc` state of the shell, its terminal and its children (`shell_waiting`, `pane_drafts.py`) | jgwill/Miadi#1299 |
| a person pressed a key in this pane | the activity time of the clients on the pane's session, in whole seconds (`key_pressed`, `pane_drafts.py`) | jgwill/Miadi#1300 |
| these rows come from the save, not from a running program | the shape of the text on the screen | jgwill/Miadi#1299, jgwill/Miadi#1300 |
| the restore of the sessions has finished | marker files written around tmux-resurrect (`unrecorded_restores`, `agent_restore.py`) | jgwill/Miadi#1312 |

## 2. Intent

### Desired outcome

- A person who comes back after a reboot finds their sessions, agents and unsent words, because tide was told what happened in each pane.
- A change tide needs in tmux has a branch, a history and a test, and can be offered upstream.

### Structural tension

tide can only read what tmux shows. We change tmux today with patch files, which have no branch to test on and nothing to offer upstream from.

### What stays as it is

- One tmux on a host, installed by `apt install miadi-tmux`, under the name and paths it has now.
- Both patches in use today.
- tide working with a tmux that lacks our changes, as it does on a Termux phone.

## 3. Specify

### The fork

- **Repository:** `miadisabelle/mia-tmux`, a GitHub fork of `tmux/tmux`. The name is proposed. Working clone: `/workspace/repos/miadisabelle/mia-tmux`.
- **Base:** an upstream release tag, with our changes as commits on top. The first base is 3.8a or later.
- **In jgwill/Miadi:** the submodule `runtime/mia-tmux` with `update = none`, and `runtime/mia-tmux.miadi-pin` naming the commit, the upstream release, and the state of each change we carry.
- **Package:** `prep/miadi-tmux.sh` builds the pinned commit in place of the tarball. Upstream's git tree has no `configure`, so the builder runs `autogen.sh` first and needs autoconf and automake.

### Where a change goes

The order is the one in `skills/miadi-submodules`: beside the code first, in the fork last. A candidate enters the fork only when tide cannot get the fact from outside tmux.

### Candidates

`C` numbers the candidate changes.

| code | change | what tide gains | where it stands |
|---|---|---|---|
| C1 | none in the fork: move to 3.8 | tmux reports `pane_last_prompt_time` and `pane_command_running`, and fires `pane-shell-prompt`. Our shells have to emit the OSC 133 marks | upstream has it |
| C2 | a format giving the time of the last key a client typed in a pane, apart from keys sent by `send-keys` | `key_pressed` reads one value for one pane | 3.8a has no such format. To offer upstream |
| C3 | a mark on rows loaded from a save, shown by `capture-pane -F` | tide never takes a restored screen for a live one | 3.8a has no such mark. To offer upstream |
| C4 | one server command that makes sessions, windows and panes from a saved file and says when it has finished | no marker files, and a cut restore is known from tmux itself | an idea. Look first at what can be done beside tmux |
| C5 | session names with colons (`0001`) | circle ids stay session names | kept. Upstream closed its issue 5820 on colons with a workaround |
| C6 | `kill-server` refused from its own pane (`0002`) | a test cannot end every session of a host | kept for now. Could be offered as an option |

The words of an unsent shell line are not a candidate. Only the shell holds them, and tide asks the shell since jgwill/Miadi#1319.

### Creative Advancement Scenario: a reboot with an unsent line

**User Intent**: find the session as it was left, and continue.
**Current Reality**: the host restarts with sessions open, agents running and a line unsent at a prompt.
**Natural Progression Steps**:
  1. The sessions come back, and the rows from the save carry their mark (C3).
  2. Each shell finishes its startup files and shows its prompt, and tmux says so (C1).
  3. tide types the agent's command or the unsent line into that shell.
  4. Until the person presses a key in that pane (C2), tide knows any change there is not theirs.
**Achieved Outcome**: the person reads their own words at the prompt and goes on writing.
**Supporting Features**: the prompt state of 3.8, the key time, the mark on restored rows.

### How upstream takes a change

Pull requests on `tmux/tmux` are reviewed there. The maintainer often applies a change to OpenBSD first, then closes the pull request, and the change reaches GitHub later. A closed pull request can therefore be an accepted one, and the pin record notes the upstream commit. A change offered upstream is general, is documented in `tmux.1`, and names nothing of Miadi.

## 4. Export

- **Who takes it up:** a mission on `/missions`, once a person approves it. jgwill/Miadi#1320 holds its address.
- **First result:** the fork at 3.8a with C5 and C6 as commits, `miadi-tmux` built from it, and the kit's install test passing.
- **Second result:** C1 in tide, then C2 or C3 in the fork.
- **Installing on a host that runs sessions:** a server of another release cannot be attached by the new client, so the sessions have to move over (jgwill/miadi-orchestration-kit#115).

## Kin

| relation | relative | where | what it asks of us |
|---|---|---|---|
| came from | Guillaume's request, 2026-12-20 | jgwill/Miadi#1320 | keep upstream contribution possible |
| came from | the plannotator-tui fork | `runtime/plannotator-tui.miadi-pin`, jgwill/gaia#87 | the same shape |
| we rely on | tmux | `https://github.com/tmux/tmux`, ISC license | take its releases, offer general changes |
| we rely on | `miadi-tmux` and its patches | jgwill/miadi-orchestration-kit `packages/miadi/deb/` | change the build there, then publish |
| we rely on | the submodule practice | `skills/miadi-submodules`, jgwill/Miadi#1107 | add the row, and move the tmux line out of "Forks that are not submodules" |
| relies on us | tide (`ironsilk`) | `runtime/tide-runtime/tide_runtime/` | read a new format only when the running tmux has it |
| relies on us | `miadi-tide`, `miadi-terminal` | jgwill/miadi-orchestration-kit `packages/miadi/deb/` | `miadi-tide` depends on tmux, and `miadi-terminal` carries its settings and the restore |
| walks beside | Returning Tide | `../returning-tide/` | the order of the restore stays there |

### Open decisions

| code | decision | who holds it |
|---|---|---|
| D1 | the fork's name and owner | Guillaume. `miadisabelle/mia-tmux` is the proposal |
| D2 | when a host moves to the new tmux, since its running sessions move with it | Guillaume |
| D3 | whether C4 belongs in tmux at all | the full specification, after trying it beside tmux |
