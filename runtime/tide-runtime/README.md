# ironsilk — Domain/Workspace Context Management
<!-- Ref: jgwill/Miadi#265; jgwill/Miadi#401 -->

> **Naming note** — This package is published on PyPI as `ironsilk`
> (https://pypi.org/project/ironsilk/). Its command is `tide`, and its Python
> import path is `tide_runtime`. The naming decision is tracked in jgwill/Miadi#359.
>
> **State-root note** — `~/.miadi/navigator` is the canonical default runtime
> state root. `MIADI_HOME` is the preferred override. Workspace/project config
> lives at `.miadi/tide.yaml`.

### Naming Migration Debt

| Identifier | Classification | Decision Surface |
| --- | --- | --- |
| `runtime/tide-runtime` | Current contract | repository path/package layout |
| `ironsilk` | Current release name | PyPI distribution name |
| `tide` CLI | Current contract | canonical console entry point |
| `tide_runtime` | Migration debt | Python import/module path |
| `MIADI_HOME` | Current contract | preferred state-root env var |
| `~/.miadi/navigator` | Current contract | default Navigator state root |
| `.miadi/tide.yaml` | Current contract | workspace/project config filename |
| `tide-runtime.service` | Migration debt | user-service unit name |


## description
`ironsilk` currently ships the Tide Runtime implementation behind
the `tide` CLI. It gives William and local agents instant
orientation across active development domains and many terminal surfaces.

## What It Does

- **R1 — Domain Detection:** Auto-detects which domain each terminal/tmux pane belongs to, using a priority chain of signals (env var → tmux name → git remote → path prefix → heuristic)
- **R4 — Terminal Focus:** Lists or switches tmux focus to a domain's terminal group
- **R2 — Context Engine:** Always-on background collector that builds a queryable snapshot of all terminal activity, scoped by domain
- **R5 — Approval Queue:** Proposed terminal actions flow through a review queue before execution
- **R7 — Session Store:** Named persistent sessions resumable from desktop or Telegram (`/resume <name>`)
- **R8 — Skill Interface:** Packaged as a Tide skill, callable from agent workflows
- **Operator cockpit:** lists, peeks and steers tmux and herdr panes. Every send passes a steer gate (live target, controller posture, interactive terminal)
- **Agent continuity:** names the agent in each tmux pane and brings the agents back after a tmux restore (`tide agents list`, `tide agents restore`, 0.9.35+)

**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)

The TypeScript side of the same runtime (`@miadi/tide`, `@miadi/tide-contract` and
Miadi's `/tide` cockpit) is described in
[How tide helps the work](https://github.com/jgwill/Miadi/blob/main/runtime/tide-runtime/docs/how-tide-helps-the-work.md).

---

## Quick Start

```bash
# Install: the miadi-tide package (jgwill/miadi-orchestration-kit, packages/miadi/deb)
# ships /usr/bin/tide, the daemon's unit and its store prune timer
sudo apt install miadi-tide          # from apt.sanctuaireagentique.com
tide service install --now           # enable the daemon, the prune timer and the agents-return timer

# Configure domains
mkdir -p ~/.miadi/navigator
cp examples/domains.yml ~/.miadi/navigator/domains.yml
# Edit ~/.miadi/navigator/domains.yml to match your domain roots

# Detect domain for current directory
tide detect

# Detect for a specific path
tide detect --cwd ~/src/Miadi

# List terminals for a domain
tide focus miadi

# Show context snapshot
tide context

# Start background daemon
tide daemon

# Enable and start the daemon, from the units miadi-tide ships
tide service install --now

# Release/install smoke gate
tide doctor --release-target 0.9.36

# Which agent runs, or ran, in each tmux pane
tide agents list

# Operator cockpit: know/enter existing tmux work
tide operator terminals
tide operator peek 7 --lines 80
tide operator attach 7
tide operator registry save
tide operator registry last-known
tide operator registry drift
tide operator checkpoint
tide operator checkpoint --write
tide operator steer-proposal 7 --message "continue from the visible prompt"
tide session new ava-260512 --cwd /usr/local/src/ironsilk
tide session attach ava-260512
```

## Fast Demo Path For This Branch

Want to try the workspace/context slice without touching your real
`~/.miadi/navigator` state?

```bash
cd runtime/tide-runtime
./examples/demo-miadi-workspace.sh /usr/local/src/mightyeagle   # runs the tide miadi-tide installs
```

What this does:
- sets `MIADI_HOME` to an isolated temp directory
- writes a one-domain config pointed at the repo you pass in
- captures a persisted context snapshot when the demo scene is frozen
- runs `detect`, `ecf observe`, `scene activate`, `scene list`, `scene snapshot`, and `scene resume`
- leaves the generated SQLite/files behind so you can inspect them after the run

You can also point the runtime at any alternate state directory yourself:

```bash
export MIADI_HOME=/tmp/tide-demo
tide detect --cwd /usr/local/src/mightyeagle
```

Preferred override for new setups:

```bash
export MIADI_HOME=/tmp/tide-demo
tide detect --cwd /usr/local/src/mightyeagle
```

---

## Configuration

### `~/.miadi/navigator/domains.yml` — Domain Registry

```yaml
domains:
  - name: miadi
    aliases: [main, mia]
    roots:
      - ~/src/Miadi
      - ~/work/Miadi
    remotes:
      - "github.com/jgwill/Miadi"
    env_var: "MIADI_DOMAIN"
    tmux_pattern: "miadi-*"

  - name: aureon
    aliases: [aur]
    roots:
      - ~/src/aureon
    remotes:
      - "github.com/jgwill/aureon"
    tmux_pattern: "aureon-*"
```

See `examples/domains.yml` for a full example.

### `~/.miadi/navigator/config.yml` — Navigator Config

```yaml
mode: observer           # observer | controller
daemon_interval: 5.0     # seconds between context polls
session_db: ~/.miadi/navigator/sessions.db
context_log: ~/.miadi/navigator/context/log.ndjson
domains_config: ~/.miadi/navigator/domains.yml
```

See `examples/config.yml` for full options.

---

## Commands

The examples below use the canonical `tide` CLI.

### Detection

```bash
# Detect domain for current directory
tide detect

# Detect for specific cwd
tide detect --cwd ~/src/Miadi

# Detect for specific tmux pane
tide detect --pane %42

# Detect all panes in current tmux session
tide detect --all-panes
```

### Focus (R4)

```bash
# List terminals for a domain (observer mode)
tide focus miadi

# List matching desktop terminal windows (Terminator/Konsole/etc.)
tide focus miadi --desktop
tide focus miadi --desktop --format json

# Activate a matching desktop window (controller mode + approval required)
tide mode controller
tide focus miadi --desktop --activate
tide focus miadi --desktop --activate --window-id 0x00eaf0d8

# Activate tmux focus to domain pane group (controller mode required)
tide mode controller
tide focus miadi
```

### Operator Cockpit

These commands are the first "avoid context rot" surface. They are deliberately
small: list the live tmux targets, inspect recent scrollback without attaching,
and print the exact attach/switch commands before changing focus.

```bash
# List existing tmux sessions/panes and their attach commands
tide operator terminals
tide operator terminals --format json

# Inspect what is happening in a session or pane without attaching
tide operator peek 7 --lines 80
tide operator peek %7 --format json

# Print the commands for entering a target
tide operator attach 7

# Execute attach/switch from an interactive controller terminal
tide mode controller
tide operator attach 7 --run

# Persist terminal awareness as append-only JSONL
tide operator registry save
tide operator registry last-known
tide operator registry drift

# One read-only "know before entering" checkpoint
tide operator checkpoint
tide operator checkpoint --target 7 --peek-lines 20
tide operator checkpoint --format json
tide operator checkpoint --write
tide operator checkpoint --target 7 --peek-lines 20 --write

# Human-reviewable follow-up proposal; no send is performed
tide operator steer-proposal 7 --message "continue from the visible prompt"
tide operator steer-proposal 7 --message-file prompt.md --write
tide operator steer-proposal 7 --message "continue" --peek-lines 40
tide operator steer-proposal 7 --message "continue" --format json
```

The registry is a read-only awareness surface after capture: `save` appends a
timestamped snapshot under the Navigator state directory, `last-known` reads the
newest persisted snapshot, and `drift` compares current tmux state with that
snapshot. It stores observed tmux fields separately from inferred Navigator
fields such as domain and attach commands.

`operator checkpoint` combines current terminals, the last-known registry
metadata, drift summary, stale/last-seen hints, and safe entry commands. It does
not capture scrollback unless `--target` is provided.

Add `--write` to save a portable Markdown and JSON handoff under
`MIADI_HOME/operator/checkpoints/` (or the resolved Navigator state directory).
This serializes the same checkpoint report;
it does not attach, resume, or mutate terminals.

`operator steer-proposal` creates a reviewed-message artifact for a specific
target. It prints manual `tmux send-keys` suggestions only; Navigator does not
send input, attach, resume, or require controller mode.

`operator send` prints the guarded send for one target. With `--run` it types
the message, and only when the steer gate passes: the target is a live pane,
the mode is controller with an unexpired lease, and stdin is a terminal (or a
reviewed service set `TIDE_ALLOW_NON_INTERACTIVE_RUN=1`). `@miadi/tide` applies
the same three checks before its own sends.

### Agents (tmux restore)

```bash
# Which agent runs, or ran, in each pane of the running tmux server
tide agents list
tide agents list --json

# After tmux restored its panes: relaunch the agents tide last saw there
tide agents restore --dry-run --force   # print the plan, touch nothing
tide agents restore                     # what the tmux post-restore hook runs
```

The daemon records the agent in each pane every snapshot: its pid, session id,
command line and launch alias, read from the pane's process tree,
`~/.claude/sessions/<pid>.json` and the binding lines under
`/src/_sessiondata/data/terminal_bindings.jsonl`. `agents restore` reads the
last snapshot from before the running tmux server started. Agents that were
running are relaunched with their launch alias and `--resume <id>`, 10 seconds
apart, while 16 GiB of memory stays available, in this order:

1. the standing duties (`tide agents duty list`);
2. the sessions that a prompt in `tide schedule list` waits for, due within 24 h of the cut or
   overdue, the soonest due first;
3. the first wave: the sessions a person steered in the 24 h before the cut, at most 6
   (`MIADI_TIDE_FIRST_WAVE`), those that were working first;
4. the person's unsent drafts, typed back at their prompts;
5. the other agents that were working: cut off mid-turn, busy, running a shell or waiting;
6. after `MIADI_TIDE_IDLE_DELAY_SECONDS` (`--idle-delay`, default 300, 0 for no wait), the agents
   that were idle, so the working ones finish their turn first.

A session that shows a window of idle shells is switched to the window where its agent came back.

A session nobody sent a message for 7 days is kept down (`MIADI_TIDE_COLD_DAYS`). It comes back when a person
opens it: once its pane has been in view for 2.5 seconds at an empty prompt, the daemon types its noted resume
command, above the memory floor (jgwill/Miadi#1319). An agent that had exited is never started by tide: opening
its pane shows one line in the status bar saying that `tide agents resume` brings it back. Set
`MIADI_TIDE_OPEN_PARKED=0` in a drop-in of `tide-runtime.service` to leave both to `tide agents recovery`.

A companion the restore left out (its person silent for longer than the window), or whose tmux session
was closed, comes back when it is needed: `tide companion open --episode <N> --run`, which the phone
service runs for a take nobody listens to, resumes the session the seat last held, from its last binding
line, on its model and in Code Mode if it ran so. It opens a new one when there is none, when Claude Code
no longer keeps its transcript, with `--brief` and with `--archive`. Words left unsent in the seat's
shell are never typed over (jgwill/Miadi#714, Episode 590).

Another person can talk with the companion in the same episode, in a ceremony of their own. Their seat is
opened with `tide companion open --conversation <folder> --run`, where the folder is
`<episode>/ceremonies/<ceremony>/companion/<yyMMddHHmm>-mia` and holds the `conversation.json` the phone
page wrote. It runs in that folder as `episode-<N>-<yyMMddHHmm>-mia-companion`, beside the episode's own
seat, with a listener of its own (Episode 587). A conversation with Orpheus, the companion for music, ends in
`-orpheus` and is opened with `--seat orpheus`.

A companion is opened in a ceremony, never on an episode alone (jgwill/Miadi#1197). `tide companion open
--episode <N>` finds the episode's root ceremony, the one its circle door opened, from the notes in the
episode's `ceremonies/` and then from the wheel. An episode that has none is refused with exit 4, and the plan's
`refusal` says why and where its Root Circle is opened. `--ceremony <id>` names another ceremony of the
episode. There, and for Orpheus in every ceremony, the seat is that of a conversation: the one open there with
that companion (with `--person`, that person's), or a new one, which `--person <name>` starts: `--run` writes
its `conversation.json` as the phone page does. The plan names the ceremony, the conversation, and whether the
seat takes a participation there. Orpheus takes part under its own name once the host names its node on the
medicine wheel (`MIADI_ORPHEUS_PERSON`, in `/etc/miadi/miadi.env` or the environment). Until then it takes no
participation, and the plan says so.

The first two parts do not wait for tmux to finish its restore. `restore-at-start.sh` starts
`tide agents restore --lead` beside tmux-resurrect: each duty, scheduled seat and first-wave session
comes back as soon as its pane is back and its login shell waits at its prompt. The post-restore
hook's `tide agents restore` then skips them and brings back the rest. The lead pass writes
`restore/lead-<server start>.json` and its log `restore/lead-<time>.log` (jgwill/Miadi#1287). The words a
person had left unsent in the input box of one of these agents are typed back as soon as its box shows,
in pieces and with Ctrl-J for a newline, so they can go on writing them. An agent that comes back later (a
session kept down after 7 days without a message and opened by a person, one resumed by hand, one slower than
the restore waited) gets its words within about a minute, once, when its box is empty and nobody is typing
there. They do not expire while the agent's conversation is still on disk (jgwill/Miadi#1300).

Claude Code shows a paste as `[Pasted text #1 +44 lines]` and keeps its words in memory, and it scrolls a
box of more rows than fit. `tide agents box-editor on`, run once per account, lets tide save the whole text:
it names a small editor of tide's in Claude Code's user settings (`env.VISUAL`), and tide asks the agent for
the box through it, with Ctrl-G, once the box has been still for a few seconds. The box stays as it was, and
the person's own Ctrl-G still opens their editor. It counts for agents started after it, and a restart then
types the full text back in place of the placeholder. `off` puts the settings back
(jgwill/Miadi#1287, Episode 587).

Codex is read the same way (`tide_runtime/codex_box.py`, measured on 0.179.0). The command above also names the
editor in `~/.codex/.env`, so on an account that ran it before ironsilk 0.9.143 it is run once more. Codex shows
a paste over 1,000 characters as `[Pasted Content 1200 chars]`. When tide asks for the box, Codex unfolds that
paste and puts the cursor at the end of the text, so tide waits longer while a person looks at it: 20 seconds
at the end of the text, 2 minutes elsewhere. In a Codex started before the command ran, a folded paste is not
kept, and tide never keeps a part as if it were the whole. The pictures in a box come back with it, for Claude
Code and Codex. One that tide cannot tell from another says `[Image #1: lost at the restart]`. A Codex that had
no prompt yet has no session to resume: tide starts it again with its own command line and types the words there
(jgwill/Miadi#1300).

A Mia companion that had
answered and was waiting for a take comes back silent, whatever else it left running; one cut in the
middle of a reply is told to continue (jgwill/Miadi#1207).

A restore types a relaunch only into a shell that waits for a key: read from `/proc`, it sleeps on
its terminal, holds its foreground and runs no child, for 1.5 s. A login shell at boot can run its
startup files for minutes, and a line typed then is read late or lost. Each agent relaunched must then
show in its pane within 20 s. If its shell waits at the prompt again, the line is typed once more;
one that still does not start is recorded `failed: the agent did not start` and kept for the next
restore, never counted as back (jgwill/Miadi#1299).

A session cut off mid-turn is told what it was doing. An agent that had exited
gets a note on its pane (`tide agents resume` brings it back), and a session with
no message for 7 days stays down (`tide agents recovery list`). Claude and hermes
resume with `--resume <id>`, pi with `--session <id>`. It runs once per tmux server start
(jgwill/Miadi#691, jgwill/gaia#89, jgwill/Miadi#1285, jgwill/Miadi#1287). The boot hook reads
`/etc/miadi/miadi.env`, so the `MIADI_TIDE_*` settings can be set there.

`tide-agents-return.timer` runs `tide agents return --run` every minute. It brings back a
session cut mid-work while tmux kept running, and once the boot restore is over, a session no
restore brought back. It answers the trust prompt Claude Code shows a resumed session for an
`--add-dir` folder, when the session's own command line names that folder. It chooses "Resume"
when Claude Code asks "Resume this conversation?" before a long, inactive one. In a Codex seat that resumes a
session, it answers "Trust all and continue" when a plugin update changed hooks the person
already trusted. A hook source never trusted is left for the person. A seat the restore
relaunched that meets a usage limit is told to continue once the limit resets.

### Subscription usage and notices (jgwill/Miadi#850)

Run the following in the Unix account whose subscription usage you want to watch.
The recipient can be a session in either local account.

```bash
tide usage
tide usage --json --account mia --account jgi
tide usage notify --to miadi-tmux://mia@gaia:coordinator --at 80,95
tide usage notify --to miadi-tmux://mia@gaia:coordinator --at 90 --for-hours 6
tide usage notify list
tide usage notify remove --to miadi-tmux://mia@gaia:coordinator
```

The marks default to 80% and 95%. A watch expires after 24 hours by default.
Use `--for-hours` or `--until` (an ISO date/time with an offset) to set its
lifetime. The session's disappearance expires the watch too. Re-registering
the same live session updates its marks and expiry while retaining its
already-delivered marks. Notices already queued remain messages.

The daemon checks each provider every 15 minutes, every five minutes when
a five-hour window is above 70%, and just after a known reset. A probe has
40 seconds to answer, or 120 seconds when the host load reaches its CPU
count (at least four). The queries spend no model turn.

Each fresh window emits one line per newly reached mark, including on the
first reading after registration. A fresh reading that confirms reopening
emits a reset line and re-arms the marks. A failed look retains the last
reading and its timestamp. Once the reading is at least 30 minutes old,
one warning per provider and outage identifies it as historical. An
unread provider warns after 30 minutes without any successful reading.
The durable session-message queue delivers notices and queues each event
once, including across retries. The message names the account, program,
window, percentage, observed time and reset time.

`tide usage --json` without account arguments still returns the current
account's reading. With one or more `--account` arguments it returns an
`accounts` array. Other accounts are read from their default Tide cache
using existing file permissions, even with `--refresh`. An unreadable
cache has an explicit error. The `shared_key` identifies subscriptions
shared by multiple accounts so a coordinator can recognize the common
limit. Watches report each account independently.

### Drafts (unsent lines at a shell prompt)

```bash
tide drafts list            # each unsent draft: state, pane, age, length, where a mctgo draft goes
tide drafts list --json     # the words too
tide drafts observe         # read every shell prompt now (the daemon does it every 20 s)
tide drafts restore --dry-run
tide drafts repair --dry-run  # what a screen left in the open drafts (jgwill/Miadi#1299)
tide drafts check           # every open draft beside the line its shell holds now; exits 1 when one differs
tide drafts versions <id>   # the versions kept, with those of earlier drafts naming the same session
tide drafts revert <id> --version <n> [--from <earlier id>]   # give one back, at its prompt too, never with Enter
```

**Where the words come from** (jgwill/Miadi#1319). The shell gives its own line. `tide_runtime/shell/line.bash`,
loaded in every interactive bash inside tmux (`/etc/profile.d/miadi-tide-line.sh` from the package
`miadi-tide`, `scripts/fn_miadi.sh` here, or `source "$(tide drafts shell-setup)"`), binds Ctrl-X Ctrl-^. tide
writes a question, sends that key, and bash writes `READLINE_LINE` to `<state root>/drafts/lines` (0700), which
tide reads and deletes. The words are the same at every pane size, in emacs and vi mode, wherever the cursor is.
A shell is asked when its screen changed, never within 3 seconds of a key pressed there, in copy mode or during a
history search. When its screen shows an older drawing of the line, the shell draws it once more.

The screen is a drawing, and before 0.9.132 it was the only source. When a pane changes size readline draws a long
line again over its old rows: one unchanged line of 3,050 characters was read as 2,963, 4,043 and 4,646, and a
draft read as 4,703 was typed back so after 16 reboots. A shell started before the hand-over was installed, or one
that is no bash, is still read from its screen. Such a reading never replaces the words tide holds when a prompt or
a repeated passage stands in it, when words are missing since the pane changed size, or when it changed and nobody
pressed a key.

**A restore proves what it gives back.** The shell takes the words into its line and gives them back, and the log
says `typed: draft, verified`. `seen on its screen` and `not confirmed on its screen` are for a shell that cannot
answer. On a machine a boot loads, a shell that answers too late is asked again, up to three times, and words it
took late are never pasted a second time. A draft read before 0.9.132 from a screen that held its line twice keeps one copy before it is typed back.

A shell's prompt is read only while its shell waits for a key there (read from `/proc`, as a restore
does), and a line whose quote closes ends the draft. From 2026-12-13 to 2026-12-15 the daemon read
restored panes while their login shells still ran `.bashrc`: an old prompt whose line left a quote
open, from the screen tmux saved, was joined to the banner printed below it, and the draft with its
banner was typed back after every reboot. An agent's box was read the same way before the agent
drew it. `tide drafts repair` takes that out: it measures the account's login output from a login
shell it starts, cuts each open draft before it, takes back from the draft's versions the words a
banner was printed over, dismisses a draft that holds no line of a person's, and at each prompt that
still shows the damaged words empties the line, clears the screen and pastes the clean words,
without Enter. Emptied without clearing, a line taller than its pane is drawn again row over row by
readline, and those rows were read as the draft: the observer refuses such a reading, and the repair
takes such a draft back to its last version read whole. A draft without anything a screen put in it
is never changed.
A pane resized by a client attaching draws its line again, and rows of the longer drawing before stay
below the cursor: when the text from the cursor on repeats words the draft already holds, the draft
ends at the cursor.

A line typed at a shell prompt and not sent, such as a long `mctgo <team> <session> '<primer>`
drafted in a `mctgo-<yyMMddHHmm>` session, lives only in the shell's memory. The daemon asks the shell
for it every 20 seconds, and 4 seconds after a look that found someone typing, and keeps it in `<state root>/drafts/drafts.json` (0600).
A pane is in view when a client whose terminal has focus shows it (tmux `client_flags`
`focused`); on a server where no client ever reported focus, an attached session stands in. The
daemon sets the tmux hooks `client-focus-out`, `client-session-changed` and `client-detached`
(index 61) to touch `drafts/wake`, so it looks within a second of a person leaving a terminal.
Its states are typing, parked (idle 300 s or out of view), sent, cleared, abandoned, restored and
expired. Each change is one `tide.draft.<state>` line in `drafts/events.jsonl`, without the
words; a `mctgo` draft's events carry `labels` (paths, packages, repositories, Miadi addresses,
issues, team). A `mctgo` draft's words travel only in `tide.draft.versioned`, written when its
text differs from its last version and it parks or is sent (Episode 548, D1 and D2). The actor
is `MIADI_ACCOUNT_PERSON` once the account is bound (`~/.miadi/person.env`), else `user@host`. After tmux restarts, `tide agents restore` types each draft back at the prompt
of the pane at its address, without Enter, once the pane shows an empty prompt, and recreates
the session when the tmux save missed it. A draft waits up to 120 s for a login shell still
starting. Until the restore types it back, the old draft on the screen tmux restored is not
read as a new draft (jgwill/Miadi#1285). Words typed back into an agent's box are cleared only by a
person: when the box is empty and nobody pressed a key in that session since, tide keeps them, types
them once more a minute later, and leaves them for the next restore if they go again
(jgwill/Miadi#1300). A picture pasted in the box is copied to `drafts/images/<draft id>/` (0600) while
its draft is open, because Claude Code keeps it in a temporary folder a restart empties; the restore pastes it
back where it stood among the words, and the copy is deleted once the draft is sent or cleared. A box is
the agent's only once the agent drew it: one in the history above the screen, or above the line that
started the agent, belongs to the screen tmux saved. The prompt is `user@host:path$ ` with optional `(env)`
prefixes; set `TIDE_PROMPT_PATTERN` (a Python regex) for another.

The drafting session is on the team its `mctgo` line names. When the line names a team and the
session (`mctgo-<yyMMddHHmm>`, or a name that starts so) has none, an observation declares it
with tmux's `@miadi-team`, the option `mct new` sets, and writes `@miadi-team-from` as
`tide draft <id> <team>`. The cockpit and the binding line then show the team instead of "no
team". A team a person declared is never replaced; tide changes only its own, when the line's
team changes. A `mctgo` line typed in any other session declares nothing.

### Clock (delayed resolution)

```bash
tide clock list          # every open delay, by date: waiting, due or owed, and whether announced
tide clock list --json
tide clock tick          # one tick now, as the daemon runs it every interval_seconds
```

The daemon reads `~/.miadi/navigator/clock.yml` at each tick. Without that file
the clock does nothing.

```yaml
lead_minutes: 60            # the event fires this long before a delay's date
interval_seconds: 60
stores:                     # coaia-narrative stores: steps with metadata.delayedResolution
  - /path/to/chart.jsonl
session_inventory:          # folders of session records with status "suspended"
  - ~/workspace/.mino/session-inventory
circle:
  url: http://127.0.0.1:3335
  token_env: MIADI_CLOCK_TOKEN   # the variable holding a credential with create_circles
witness:
  seat: mino-261019-inventory    # its inbox defaults to clock/inbox/<seat>.jsonl
```

A delay is announced once, when its date minus `lead_minutes` has passed. A date
already past is announced as `owed`. A delay that has ended is never announced. A chart
step and the suspended session it names count as one delay. The event `clock.delay_due`
goes to `audit/daemon.ndjson` and to the witness inbox. The clock then opens a one-time
talking circle with `POST /api/circles`, holding the delay's follow-up prompt. Without a
credential that carries `create_circles`, or when Miadi refuses it, the circle is written
to `clock/circles-owed.jsonl` with the request that opens it.

### Context (R2)

```bash
# Show full context snapshot
tide context

# Filter by domain
tide context --domain miadi

# JSON output
tide context --format json

# Context from last 30 minutes
tide context --since 30m
```

### Sessions (R7)

```bash
# Tmux-style named session plan (dry-run by default)
tide session new ava-260512 --cwd /usr/local/src/ironsilk
tide session attach ava-260512

# Execute from a local human-controlled terminal
tide mode controller
tide session new ava-260512 --cwd /usr/local/src/ironsilk --run
tide session attach ava-260512 --run

# Create a named session
tide session create aureon-refactor-2025

# Resume a session
tide session resume aureon-refactor-2025

# List all sessions
tide session list

# Archive a session
tide session archive aureon-refactor-2025
```

`session new` and `session attach` are tmux-backed verbs for the v0.7.0
Hermes-Agent CLI base. They print exact tmux commands by default; execution
requires `ACTIVE_CONTROLLER` mode and an interactive local terminal.

### Doctor / Release Gate

```bash
tide doctor
tide doctor --release-target 0.9.36 --strict
tide doctor --release-target 0.9.36 --require-daemon --strict
```

`doctor` checks package version, state/config shape, tmux availability, daemon
ping/context readiness, user service hints, and the operator/session CLI
surfaces needed before workspace registry work.

### Mode

```bash
# Check current mode
tide mode

# Switch to active controller (enables tmux actions)
tide mode controller

# Switch back to observer (safe default)
tide mode observer
```

### Tide Studio

```bash
tide studio --cwd /path/to/workspace
```

Tide Studio is the Textual workspace cockpit. The Explorer opens directories,
opens `.miadi/tide.yaml` project configs, and previews small UTF-8 text files.
File preview is read-only in observer mode. When the operator has explicitly
enabled controller mode, the file panel becomes editable and writes only after
Save or `Ctrl+S`.

### Daemon

```bash
# Start daemon (blocks; use & or a process manager)
tide daemon

# Start with custom poll interval
tide daemon --interval 10

# Scene launch opens a terminal/editor for a stored workspace. On systems with
# Terminator installed, Navigator prefers Terminator for new terminal windows.
tide scene activate /path/to/project --launch

# Daemon writes to:
#   ~/.miadi/navigator/context/latest.json    (last snapshot)
#   ~/.miadi/navigator/context/log.ndjson     (rolling log)
#   ~/.miadi/navigator/daemon.pid             (PID file)
```

### User Service

The daemon observes one user's terminals, desktop windows and tmux panes, so it runs as
that user's service. The `miadi-tide` package ships it: `/usr/lib/systemd/user/tide-runtime.service`
runs `/usr/bin/tide daemon --interval 60.0` over the venv the package builds, and
`tide-store-prune.timer` keeps its store to 7 days. A new ironsilk reaches the daemon through a
new `miadi-tide` (RELEASE.md).

```bash
tide service install --now     # systemctl --user enable --now tide-runtime.service tide-store-prune.timer tide-agents-return.timer
tide service status            # the unit, then systemctl --user status
tide service restart
tide service stop
tide service uninstall         # disable both; the package keeps its units
tide doctor --require-daemon   # user_service ok packaged ..., then READY package=<version>
```

`tide service` reads the packaged unit and refuses when it is missing (it names the package to
install) or when a unit in `~/.config/systemd/user/` of the same name overrides it. Settings
that differ per user go in a drop-in, `~/.config/systemd/user/tide-runtime.service.d/*.conf`.

If `~/.miadi/navigator` exists but is not accessible to your current user,
Navigator falls back to `~/.local/state/tide-runtime`. If `systemctl --user`
is unavailable, keep using `tide daemon` in a terminal or a local process
manager until the desktop session imports user services.

### Cockpits

There is not yet a floating desktop window. The working surfaces are:

- `tide studio` — the Textual cockpit: Explorer, presence rail of herdr agents,
  focus pane with a controller-gated steer card
- Miadi's `/tide` page — the web cockpit, on `@miadi/tide`: panes grouped by
  domain, peek, steer, and annotating an agent's last reply from a phone or a desk
- `tide context`, `tide focus <domain> --desktop`, `tide session ...` — the CLI views
- `app/docs/miadi-agent/navigator` in Miadi — a design mock of the overlay,
  approval queue and Telegram continuity (first commit c83c2a91, 2026-04-29).
  It is not a running surface.

The desktop overlay is specified in
`rispecs/tide-runtime/05-ui-surface.spec.md`, but implementation remains the
next product step.

---

## Architecture Overview

```
domains.yml ──► DomainDetector ──► ContextEngine ──► Daemon
                                              │
                                     ┌────────┼─────────┐
                                     │        │         │
                                 SessionStore  ApprovalQ  Focus
                                     │
                                    CLI (tide)
```

**Data flow (Phase 1):**
1. `DomainDetector` reads `domains.yml` and detects domain identity for tmux panes
2. `ContextEngine` polls tmux and desktop windows every N seconds and builds `ContextSnapshot`
3. `Daemon` runs `ContextEngine.start_continuous()` and writes to `~/.miadi/navigator/`
4. `tide` commands query the daemon or directly invoke detection/focus

---

## Integration with Hermes Skill Ecosystem

The navigator is packaged as a Tide skill at `skills/navigator.skill.yml`. Any Hermes-class agent can load this manifest and call:

- `navigator.focus(domain)` — list or activate domain terminal group
- `navigator.context(domain?, format?)` — get context snapshot
- `navigator.propose(action)` — queue a terminal action for approval
- `navigator.session.resume(name)` — rehydrate a named session
- `navigator.session.list()` — list all sessions

See `rispecs/tide-runtime/04-skill-contract.spec.md` for full action definitions.

---

## Development

```bash
# Install in development mode, in a venv of your own (a host runs the miadi-tide package)
pip install -e ".[dev]"

# Run directly
python -m tide_runtime.cli --help

# Use the installed console entry point.
tide --help
```

### Project Structure

```
runtime/tide-runtime/
├── tide_runtime/
│   ├── models.py             # data models
│   ├── config.py, paths.py   # config and the MIADI_HOME state root
│   ├── domain_detector.py    # R1 — domain detection
│   ├── context_engine.py     # R2 — context (tmux, desktop windows, agents); snapshot index kept 7 days
│   ├── sqlite_async.py       # async SQLite helpers
│   ├── focus.py, desktop_focus.py, desktop_observer.py  # R4 — terminal and window focus
│   ├── approval_queue.py     # R5 — action approval
│   ├── session_store.py, tmux_session.py  # R7 — named sessions
│   ├── scene.py              # workspaces (`scene` is the deprecated alias)
│   ├── terminal_inventory.py, terminal_registry.py, terminal_checkpoint.py  # operator awareness
│   ├── terminal_steer.py, terminal_send.py  # steer proposals and the gated send
│   ├── herdr.py              # read/steer client for the herdr multiplexer
│   ├── zellij_bridge.py      # Zellij plugin ingest
│   ├── pane_agents.py        # which agent runs, or ran, in each pane
│   ├── launchers.py          # launch aliases and per-kind resume rules
│   ├── agent_restore.py      # `tide agents restore`
│   ├── audit.py, release_gate.py, service.py, daemon.py
│   ├── tui/                  # `tide studio`
│   └── cli.py                # tide CLI
├── docs/
│   └── how-tide-helps-the-work.md  # the Python runtime and its TypeScript side
├── foundations/              # inquiry artifacts behind the Studio slices
├── skills/
│   └── navigator.skill.yml   # Tide skill manifest
├── examples/
├── tests/
├── pyproject.toml
├── RELEASE.md                # publishing (from gaia: upload as jgi)
└── README.md
```

---

## Specs

- Master: `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
- Domain Detection: `rispecs/tide-runtime/01-domain-detection.spec.md`
- Context Engine: `rispecs/tide-runtime/02-context-engine.spec.md`
- Session Store: `rispecs/tide-runtime/03-session-store.spec.md`
- Skill Contract: `rispecs/tide-runtime/04-skill-contract.spec.md`
- UI Surface: `rispecs/tide-runtime/05-ui-surface.spec.md`
- Daemon Lifecycle: `rispecs/tide-runtime/06-daemon-lifecycle.spec.md`
- Mode And Safety: `rispecs/tide-runtime/07-mode-and-safety.spec.md`
- Threat Model: `rispecs/tide-runtime/08-threat-model.spec.md`
- Telegram Bridge: `rispecs/tide-runtime/09-telegram-bridge.spec.md`
- Domain Relational Graph: `rispecs/tide-runtime/10-domain-relational-graph.spec.md`
- Zellij Augmentation: `rispecs/tide-runtime/11-zellij-augmentation.spec.md`
- Tmux Focus Tracking: `rispecs/tide-runtime/12-tmux-focus-tracking.spec.md`
- TmuxAI Observe/Act Harness: `rispecs/tide-runtime/13-tmuxai-observe-act-harness.spec.md`
- Presence-First Studio: `rispecs/tide-runtime/14-presence-first-studio.spec.md`
- Agent Continuity: `rispecs/tide-runtime/15-agent-continuity.spec.md`
- Steering Clients And Cockpit: `rispecs/tide-runtime/16-steering-clients-and-cockpit.spec.md`
- Status: `rispecs/tide-runtime/STATUS.md`

Academic grounding for the multiplexing and workspace model lives in Miadi's
`foundations/terminal-workspace-orchestration/`, `foundations/tide-runtime-tmuxai/`
and `foundations/ai-native-terminal-multiplexer-integration-layer/`.
