# @miadi/chronicle-tui

<!-- {% raw %} -->

Browse the Miadi Chronicle from a terminal, and take part in its talking
circles. `miadi-chronicle` lists every episode, filters them as you type,
searches their text, reads a vessel's files, and opens the room, the wheel or
the vessel. With your person token it enters the circles you sit in: you read
the turns and the diary, speak, witness, write in the diary and close a
ceremony, as yourself.

```bash
npm i -g @miadi/chronicle-tui
MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle miadi-chronicle
miadi-chronicle 349                        # open on one episode
miadi-chronicle --search "talking circle"  # open in full-text mode
miadi-chronicle --root <dir>               # another checkout
```

On Termux, install with `--ignore-scripts`. Node 22 or later.

## Keys

| key | does |
|---|---|
| `/` | type a filter (Enter or Esc leaves the filter) |
| Tab | title filter or full-text search. In an open file: the next reference (Shift+Tab: the previous one) |
| ↑ ↓ `j` `k`, PgUp PgDn, `g` `G` | move |
| Enter, `l`, → | open: an episode's files, a file, a search hit |
| Enter on a reference | a chronicle reference opens that episode. A ceremony or circle opens as your seat allows (else its pages) |
| Esc, `h`, ← | back |
| `o` | the doors of the reference, file or episode in focus: room (local, tailnet, public), wheel, vessel. Enter opens one |
| `r` | the phone door as a QR code (`i` inverts it for a light terminal) |
| `p` | the five-stage proof (git and the wheel, on demand) |
| `a` | the episode's attention items, Open and History (Tab), each with what it cites. Enter reads one; Enter again answers an open one |
| `!` | the chronicle's attention board: every open item, newest asked first, filtered by `/`. `e` on an item opens its episode |
| `c` | talking circles: the ceremonies held in the episode in focus, the circles gathered for it, yours, the others |
| `v` | hold a Miadi review in the episode (writer token) |
| `i` | the episode's inquiries and, when you may write, the shelf: Enter attaches one, a dry run first, `y` confirms |
| `H` | what the episode holds beside its text: Deep Diver notebooks, prototypes, traces and prompts, RISE specs, screenwalks; Enter shows each one's doors |
| `B` | light or bank the fire in the forge, for someone who may tend it (the header says which it is); what changes is shown first, `y` does it |
| `t` | the episode's companion seat (Mia) through tide: the plan first, `y` runs it only when it would act, `A` asks again archiving the running session |
| `T` | this machine's tmux sessions, the episode in focus's first. Inside tmux: Enter shows one on the right, `+` adds one below it (two at most), `e` goes to its episode; the list stays open. Outside tmux, Enter hands the terminal over until you detach |
| `N` | a new tmux session on a team, from the list or from `T`: choose the team, then its name, folder, agent, Remote Control and first prompt. The plan is shown first, `y` starts it, and `T` opens with it selected |
| `W` | draft a session for the episode in focus: Tab completes a path, a Miadi address (`miadi-…`) or a person (`@`); Enter chooses the team and the session's name; `y` types the line into a `mctgo-<yyMMddHHmm>` session of its own, not sent. Esc keeps the words on this host and `W` comes back to them |
| `w` | the drafts shown to you, by their relations, never their words (with a person token). The header counts what changed since you last opened it (`✎ 2`), asked every 30 seconds. Enter shows a draft's relations, Enter on one its doors, `e` its episode; `i` asks what the draft implies, and the window shows the question waiting, decided, then answered |
| `F`, `X` | with sessions on the right: focus them in turn (Alt+s in one comes back); detach them all (they go on). Inside a split, `prefix prefix d` detaches that one; its border says so |
| `L` | relate episodes: `L` marks the one in focus, move to the other, `L` again, say why (relates to or continues from, one way or both). Esc forgets the mark |
| `?` | all keys, the sessions list's, the marks window's and `y` among them; it scrolls when the screen is shorter (↑↓ PgUp PgDn g G) · `q` quits from the main view (in a window it closes the window) · `Q` quits from any window, except while typing the filter · Ctrl+C quits too |

Under 90 columns (a phone, a narrow split) one pane shows at a time: the list
gives its whole width to titles, the selected episode's full title and reading
sit under it, and Enter opens the episode as a card with its goal and files.
Wider, the list and the episode sit side by side. The list shows how long ago
each episode was (`3d`, `5w`, `4mo`) instead of the full date, which the
episode card spells out.

No Ctrl chord is taken, so tmux (`C-b`) and herdr (`prefix+…`) keep theirs.
tmux drops OSC 8 links unless `hyperlinks` is in `terminal-features`
(`set -as terminal-features ',*:hyperlinks'`), so every door also prints its
full address.

## Teams

The factory groups agent sessions into teams, each with a human lead and an
agent lead. `miadi-chronicle teams`, or `mct` for short, reads the list and
starts a tmux session on a team.

```bash
mct                                    # every team, its leads, its live tmux sessions
mct list                               # every team in two or three lines: what it is for, in its own words
mct models                             # the models this account can start a seat on, and why the others are left out
mct T1                                 # one team: how a session joins it, its live sessions, its README section
mct new                                # on a terminal: the form that `N` opens in the browser
mct new T1 t1-url-return               # a tmux session on T1 in this folder, Claude waiting for your prompt
mct new T1 t1-url-return --cwd ~/src/app --launch claude -d
mct new T1 t1-url-return --dry-run     # the tmux commands, nothing run
mct new T1 t1-url-return --remote -d "Read the AGENTS.md here, then wait for me."
mct new T1 t1-url-return --mission <prompt>.v2 --authorized-by <who> -a
mct new T1 t1-url-return --ceremony miadi-ceremony://<id>   # its agent takes part in that ceremony (repeat --ceremony for several)
mct new T1 t1-url-return --launch "claude --resume <session id>" --ceremony <id> --ceremony <id>
mct --help                             # the options, then the team list
mct list --json                        # the teams and what this host may launch, for a program
mct new T1 t1-x --dry-run --json       # the plan and its fingerprint, for a program
mct new T1 t1-x --json --expect <fp>   # start that plan and no other: the pane, or exit 4 with why
```

Team IDs are case-insensitive on input (`t8` and `T8` name the same team). The
canonical ID from the teams catalog is shown and stored in tmux.

A host names what a person may choose to start an agent with: `MIADI_TEAM_LAUNCH`
first, then the comma list `MIADI_TEAM_LAUNCHES`, then `claude`. The browser's form
and the Tide cockpit offer these names and no others.

`new` creates the session, declares its team with the tmux session option
`@miadi-team`, then starts the agent in its pane, in that order: the agent's
binding line reads the team once, when it starts. The agent runs in an
interactive shell, so aliases work, and the pane keeps a shell after it
exits. It attaches (inside tmux, it switches to the session) unless `-d`, and
never touches a session that already exists (`-a` attaches even after an
earlier `-d`, so a wrapper that defaults to `-d` can be overridden). The launch
is `--launch`, else `MIADI_TEAM_LAUNCH`, else `claude`. `--model <id>` appends
Claude Code's `--model`, and each `--env NAME=value` is exported for the agent
alone and unset when it exits:

```bash
mctgo T2 t2-pde-lifecycle --cwd <episode> --model claude-fable-5-2 \
  --env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --no-remote --prompt-file brief.md
```

Code Mode does not start with Remote Control, so `--env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1`
with `--remote` is refused. `--no-remote` wins over the `--remote` that `mctgo` passes first.

With `--no-launch`, each `--env NAME=value` is exported in the shell, so an agent
started there by hand inherits it. `mctshcodemode` (`mctshcm`) uses this for a shell
in Code Mode on a chosen model: `--env CLAUDE_CODE_EXPERIMENTAL_CODE_MODE=1 --env
ANTHROPIC_MODEL=<id>`. The wrappers that start Code Mode seats (`mctgocodemode`,
`mctshcodemode`, `mctdraftcodemode`) are in `scripts/fn_miadi.sh` of jgwill/Miadi.

`mct models` lists the models this account can start a seat on. The candidates are
`models.json`, beside the teams list, read at each use: add `{ "id": "claude-…", "name": "…" }`
there and the model is offered, with no new version of this package. `MIADI_CODE_MODE_MODELS`
(a comma list) replaces it for one account, and a host without the file is offered Claude Code's
aliases (`fable`, `opus`, `sonnet`, `haiku`). Left out is a model its plan reaches only on usage credits
when the account cannot pay with them. The plan is read from tide's store of the
account's subscriptions (`tide usage`, `~/.miadi/navigator/subscriptions.json`), else from
Claude Code's cached account. The credits come from Claude Code's cache, the facts tide
reads before it resumes a session. On a Pro plan with no usage credits, Fable is left out
and the default is the next model, Opus. `--shell` prints `key=value` lines, which
`_mct_pick_model` in `scripts/fn_miadi.sh` reads for the Code Mode question, `--json` the
same for a program, and `mct list --json` carries them as `models`. A `--model` or
`--env ANTHROPIC_MODEL=<id>` the account cannot run starts the seat on the account's
default instead, with a note on standard error, so a seat never stops at Claude Code's
usage-credits question before its first prompt. `MIADI_TIDE_KEEP_MODEL=1` keeps every
model, and `MIADI_TIDE_MODEL_FALLBACK` names the model used instead.

Three options make a session ready for the Claude app on a phone without
anyone waiting at the terminal. The agent starts with `-n <session>`, what
`/rename` does (`--no-name` leaves it out for an agent that is not Claude
Code). `--remote` adds `--remote-control <session>`, what `/remote-control`
does. `--prompt <text>` or `--prompt-file <file>` is a primer: it is kept in
`MIADI_PRIMERS_DIR` (default `~/.miadi/primers`), and a detached helper waits
until the agent has started (its binding line) and its screen holds still,
then pastes it and presses Enter, and writes `<primer>.sent` or
`<primer>.failed` beside it. Words after the session name are a primer too.
The primer is never on the agent's command line, because a launcher such as
`claude "$@" --dangerously-skip-permissions` puts its own flags after the
arguments it is given, and tide's restore relaunches that command line after a
reboot.

`--mission <prompt>.v<N> --authorized-by <who>` starts the seat on a mission
that `miadi-run prepare` pinned (its record under `MIADI_RUN_HOME`, default
`~/.miadi/missions`). The agent runs with `MIADI_RUN_MISSION`, so its binding
line names the mission. Its primer is `Read <brief> whole first; it says why
you are opened.`, and the brief has it read the pinned prompt version from the
tracing provider. Once that is pasted, `miadi-run given <mission> --session
<session> --authorized-by <who>` records the seat, and its output is kept in
`<primer>.given`. A mission already launched or given is refused, and the
person's name is never assumed. The script is `MIADI_RUN_SCRIPT`, else
`skills/miadi-run/miadi-run.mjs` in the orchestration kit.

`--ceremony <id>` names the ceremony the session takes part in, by its whole id
or its address `miadi-ceremony://<id>`. `mct` first asks Miadi whether a session
of this account may take part, with the account's key (`MIADI_ACCOUNT_TOKEN`,
never `MIADI_PERSON_TOKEN`, at `MIADI_API_URL` when it is set). A ceremony that
is not open to the account, that is closed, or that does not exist is refused in
plain words, and nothing is started. The agent runs with `MIADI_CEREMONY` and
`MIADI_CEREMONY_ROLE`, and the session itself writes its participation: for
Claude Code, the plugin `miadi-session-observability` 0.1.70 does it at the
start, says `session.ceremony` in the binding line, and changes the
participation when the session ends. `--role` says what it does there: `worker`
(the default), `witness`, `coordinator` or `companion`. `--dry-run` asks Miadi
too, and `--json` answers a refusal like any other (exit 4).

Repeat `--ceremony` when the session takes part in several, new or resumed with
`--launch "claude --resume <session id>"`. Miadi is asked about each, and one
that refuses starts nothing. The role is the same in each. `MIADI_CEREMONY` then
holds the ids separated by commas, which the plugin reads since 0.1.72: an older
one takes no place at all. At a resume, a place that a person suspended stays
suspended, and the session is told how to take it again.

A session's team, in this order: declared (the tmux option, or `MIADI_TEAM`
in the agent's environment), its name in a team's `sessions`, the longest of
a team's `folders` it works in, a team's `name_patterns`. The list is
`MIADI_TEAMS_FILE`, else `$MIADI_ORCHESTRATION_KIT_ROOT/teams/teams.json`.
Each team's text is its section of `teams/README.md` beside that file.

A team does not change what the agent loads yet: every team starts with the
same launcher.

## Drafting a session

`W` opens a drafting space for the episode in focus, in the list or open. The
draft starts by naming the episode (`miadi-chronicle://<number>`), and Tab
completes the word being written:

| the word starts with | completes with |
|---|---|
| `/`, `~/`, `./`, `../`, `$NAME/` | folders (with a `/`, so Tab goes on) and files on this host; hidden ones when the word starts with `.` |
| `miadi-`, `rise` | the address schemes: `miadi-chronicle://`, `miadi-foundation://`, `miadi-circle://`, `miadi-ceremony://`, `miadi-review://`, `miadi-tmux://` and the others of the grammar |
| `miadi-chronicle://` | episodes, by number or by a word of the title (`miadi-chronicle:548` is written with `//`) |
| `miadi-foundation://` | foundation packets in `MIADI_FOUNDATIONS_ROOT`, else `$MIADI_SRC/foundations` |
| `miadi-circle://`, `miadi-ceremony://` | the circles you see, the episode's first, and the ceremonies it held (with a token) |
| `miadi-review://` | the reviews the episode holds (`reviews:` in its `episode.yaml`) |
| `miadi-tmux://` | `<account>@<host>:<session>` for this machine's tmux sessions |
| `@` | the people of the factory, human and agent, as `@Name` (with a token), then the folders where the browser runs (`@app/tide`) |

One candidate is written at once. Several open a list: ↑↓ choose, Tab or
Enter takes one, Esc closes the list. What they all start with is written
first.

The words are kept on this host while you write, one file per episode and
browser under the state directory (`drafts/`, 0600), so a crash or Esc loses
nothing. They never go to the app from here.

Enter asks for the team and the session's name (`-<yyMMddHHmm>` ends it), then
shows the line before anything happens. `y` opens a tmux session of its own,
`mctgo-<yyMMddHHmm>`, gives it the agent's session id now
(`MIADI_DRAFT_SESSION_ID`), and types at its prompt, without Enter:

```bash
mctgo T8 t8-topic-2611171530 'miadi-chronicle://548 the words, with any quote closed'
```

That is the session the shell function `mctdraft` leaves a person to finish,
with the words already in it. tide keeps such a line like any draft: its
versions, ready and judged, and typed back after a reboot. Enter in that
session starts the agent, with the id chosen here. The sessions window opens
on it.

## Drafts shown to you

An author can show one of their drafts to you by name. `w` lists every draft
shown to you, from the Miadi app at `--url`, as the person your token names:
the session it would start, its team, its state, its version, when it changed
and who showed it, and the episodes, ceremonies, packages and capabilities it
names that you may open. Its words never reach you. A draft that is no longer
being prepared shows its ending and no relation.

`i` asks what a draft implies. The question carries no words. The author's
side decides it, and the answer comes back in the words they approved. One
question waits at a time.

The browser asks the app every 30 seconds while a token is set, and the
header counts the drafts that changed since the window was last open. This
works from any host that reaches the app.

## A host with no chronicle

With no `--root` and no `MIADI_CHRONICLE_ROOT`, and a token, the browser is a
client of the app: it lists the episodes the app shows you
(`GET /api/chronicle/catalog`), and nothing is read from this disk.

```bash
miadi-chronicle --env ~/.env.miadi --url "$MIADI_URL_BASE"   # the file holds MIADI_PERSON_TOKEN
```

The list, the title filter, `w`, `W`, the doors (`o`, `r`), the circles and
what an episode holds work as on the app's host. An episode's files, the
full-text search, its attention and the five-stage proof stay on the app's
host: the browser says so and `o` opens the episode's room there.

## Acting through the Miadi app

Reading needs no one. Anything that depends on who is reading, and every
write, goes through the Miadi app's own routes, with its own gate.

```bash
miadi-chronicle --env ~/.env.miadi-writer        # a file holding MIADI_API_TOKEN_WRITER
miadi-chronicle --url "$MIADI_URL_BASE"          # this host's public front, from miadi-config
```

- **Two tokens, each for what it is.** `MIADI_PERSON_TOKEN` is you: it is the
  bearer of every read, so the header names you and a ceremony or circle shows
  what your seat allows. Unset, `MIADI_ACCOUNT_TOKEN` is you: who this Unix
  account acts for, from `~/.miadi/person.env`. `miadi-config check` says who
  that is. `MIADI_API_TOKEN_WRITER` passes the write gate: it is
  the bearer of writes, with you named beside it in `x-miadi-person-token`, as
  the app expects an agent acting for a person. Either alone does what it can.
- **`--env <file>`** loads only these keys from a `KEY=value` file (`export`,
  quotes and `#` comments are understood, nothing is expanded, `PATH` is never
  touched): the two tokens, `MIADI_CHRONICLE_ROOT`, `MIADI_WEB_URL`,
  `MIADI_URL_BASE_INTERNAL`, `MIADI_URL_BASE`, `MIADI_CHRONICLE_MW_URL`.
- **The app** is `--url`, else the local app (`MIADI_WEB_URL` or
  `127.0.0.1:3335`), then the tailnet one (`MIADI_URL_BASE_INTERNAL`). The
  public front is used only when named with `--url`. A token travels over
  https, or plain http to this machine only.
- **What you see is what the web room would show you** (jgwill/Miadi#712). A
  visitor sees no `community` episode and nothing under `captures/` or
  `ceremonies/`. A reader the app names sees community episodes (◇); a reader
  the app lets write sees the room's private folders too.
- **A ceremony or circle reference** opens as the ceremony or circle itself
  for a person the app seats, as its page would. Otherwise it shows its pages,
  and never the wheel's record.
- **Attention** works as in the web room, through `@miadi/attention-core`: the
  board (`!`) and each episode's panel (`a`) read the vessels exactly as the
  room does; an answer is checked the same way and posted to
  `POST /api/chronicle/attention`, and the wheel is reported, never assumed.
- **A review** (`v`) posts to `POST /api/chronicle/episodes/{ref}/reviews`;
  with your person token its talking circle opens in your name.
- **Lineage** (`L`) is the room's lineage form
  (`POST /api/chronicle/episodes/{ref}/lineage`): the door writes
  `episode.yaml`, puts the edge and its words on the wheel, and lands the
  commit. Offered when the episode door says it would take the write
  (`capabilities.mint`). The episode card shows what each episode continues
  from and relates to.

Write actions declare `effect: "write"` and are offered only when the app said
it would record them.

## What an episode holds

Episodes hold more than text (jgwill/Miadi#769): Deep Diver notebooks,
prototypes made from them, traces and prompts, RISE specifications and
screenwalks. `H` lists them from the episode's routes
(`GET /api/chronicle/episodes/{ref}/notebooks|prototypes|tracing|rispecs|screenwalks`,
public), and Enter shows each one's doors.

Their addresses are chips in any file: `miadi-notebook:<uuid>` (▤),
`miadi-prototype:<slug>` (▣), `miadi-tracing:<domain>/<resource>/<id>[@<v>]`
and its `miadi-trace:` and `miadi-prompt:` aliases (≋), and
`rise://<owner>/<repo>/<path>` (⌘). An address carries an identity, never a
location, so each opens through the app's open door
(`/api/chronicle/open?uri=…`) on every front the browser knows, which
redirects to what the reader may see; a RISE spec also opens on GitHub.

## The fire in the forge

The header says whether the fire in the forge is lit or banked
(`GET /api/forge-state`, read every 30 s). Banked, STC webhook events stop
steering stcbot and a steer is held for its seat instead of being lost
(jgwill/Miadi#747). Someone who may tend it (`tend_fire`) gets `B`, which says
what changes and lights or banks it on `y`.

## Sessions on the right

Run the browser inside tmux and `T` lists the sessions on this machine, each
with the episode it works in (the vessel its pane is in, or the number its
name carries), the sessions of the episode in focus first. The list stays open
while you work with it:

- **Enter** shows the session on the right of the browser, live, as a client of
  its own (`env -u TMUX tmux attach`). Whatever was on the right is detached
  first, so Enter on the next session swaps it in.
- **`+`** adds the session below the one on the right, up to two (`MAX_BESIDE`).
- **`e`** closes the list and goes to the session's episode.
- **`m`** fetches the agent's last reply from the selected session's pane and
  shows its blocks with the marks on them, each with its author; Enter on a
  block adds a mark, signed as you. **`D`** shows the review exactly as it
  would be pasted, and pastes it into the agent's prompt on `y`, without
  pressing Enter (see "Marks" below).
- **Under the list**, the selected session's agent: who it is (agent, name,
  team, state), what it was asked last, the files it wrote, its commits,
  pushes and publications, and what it said last. The join of a session to
  its pane and the reading of what it did come from `@miadi/hooks-interpreter`
  (`join --live`, `digest`), run on this host in a child process, from this
  host's session data; nothing of it leaves the machine.
- **`F`** focuses the sessions on the right in turn; you type in them directly.
  **Alt+s** in a split brings the focus back to the browser, where the list
  is. The key is bound in tmux only while a split is open, acts only in a
  split's pane (anywhere else it passes the key on), is left alone when you
  bound it to something already, and is removed with the last split. Set
  `MIADI_CHRONICLE_RETURN_KEY` to another tmux key, or `none`. `prefix ;`
  (tmux's last pane) comes back too.
- **`X`** detaches every session on the right. `prefix prefix d` inside a split
  detaches that one (the prefix once goes to your tmux, twice to the session's
  client). Either way the sessions go on, and with the last split the window's
  border goes back as it was.

Each split's border names its session and says how to come back. The header
shows `⇆ <session> · <command> · <idle>` for each. The episodes of the
sessions on the right are read every 5 s, and a file changed in the last 15
minutes is marked ●, so you see what an agent is touching.

While you type in a split it is that session's most recent client, so the
session's window takes the split's size, as with any tmux client, until its
own client is used again. The browser never types into a session; only your
keys reach it, and tmux never inherits a token. Outside tmux, Enter runs
`tmux attach` in this terminal and `prefix d` brings you back.

## Marks on an agent's reply

From Episode 120's marks spec (`branches/marks/spec-terminal-marks.md`): mark a
session's reply, deliver the marks to the agent, and press Enter, as three
separate acts and permissions. All three are here.

| key | does | route | permission |
|---|---|---|---|
| `m` | fetch the agent's last reply from the pane, show its blocks and marks | `POST /api/tide/annotate/resolve`, `GET …/marks` | `tide_annotate` |
| Enter on a block | write a note beside it, then Enter adds it as a mark, signed as you | `POST /api/tide/annotate/mark` | `tide_annotate` |
| `D` | show the review as it would be pasted, then paste it on `y` | `GET /api/tide/annotate/export`, `POST …/deliver` | `tide_deliver` |
| Enter after the paste | on by default for a reader who may; `s` in the delivery window switches it | `POST …/deliver {submit: true}` | `tide_submit` |

- **Every block whole, its marks beside it.** The window shows each block of
  the reply in full, wrapped to the screen, with its thread in a column on the
  right, as the cockpit's annotator lays it out on a desktop: the block's kind
  and how many marks it holds, then each mark's author, the words it quotes
  when it is on words inside the block, and its note. When the words would be
  narrower than 40 columns, the thread goes under its block. ↑↓ moves from
  block to block and shows the block whole when it fits; PgUp, PgDn and Space
  page through a long reply and move the selection onto what is shown; `g` and
  `G` go to the first and last block. The keys line says which rows are shown.
- **The note is written where it will stay.** Enter opens the note box in the
  block's thread, after the marks already there, signed with your name. The
  window keeps the block whole with a few rows of the blocks before and after
  it, and those step back in grey, so you see what came before, what is
  already said and what comes next while you write. Enter sends, Esc cancels,
  a paste keeps its line breaks. When the marks are read again the box gives
  its place to your mark.
- **A note not sent is kept.** The words of a note are written to this host
  as they are typed. Esc closes the box and leaves them beside the block,
  marked "not sent"; Enter on the block opens them again, and Enter there
  makes them a mark. Empty the box and press Esc to drop it. The delivery
  window says how many notes are not sent yet, and on which blocks.
- **Many browsers at once.** Each `miadi-chronicle` keeps its own place and
  its own notes, keyed by where it runs (its tmux pane address, else
  `herdr`, else this terminal), and never writes another's. Each shows the
  others' notes beside their blocks as they are typed: "✎ Mia · writing in
  annotating-t3:0.0", or "not sent, in …" when that browser has stopped.
- **Who is writing, for the cockpit and the factory.** Opening a note,
  typing, Esc and sending tell the app who is writing on which block of the
  pane's reply, and from where (`POST /api/tide/annotate/presence`, as the
  person): "✎ Guillaume is writing on part 4 · in the terminal
  annotating-t2:0.0" shows above the cockpit's annotator, and each change is
  a line the factory reads. Only the length of a note goes, never its words.
  An app without the route changes nothing here.
- **The same reply comes back.** The app writes a new vessel for every fetch,
  so `m` keeps the replies it fetched for a session and reuses the newest
  one while the agent has not answered since: its marks and its notes are
  still there. When the agent has answered and notes wait on the earlier
  reply, the header says so and `o` opens that reply.
- **`--resume`.** `miadi-chronicle --resume` comes back where this pane was:
  the episode, the reply being marked, the block, and the note in its box.
  While it runs it leaves `@miadi-resume` on its tmux pane, so `tide agents
  resume` in that pane brings it back after a crash (the note carries no
  session id, so tide's restore never takes it for an agent). Quitting
  removes it. The place, the notes and the replies are kept in
  `$MIADI_CHRONICLE_STATE_DIR` (default `~/.local/state/miadi-chronicle`),
  folders 0700 and files 0600; the words of a note never leave this host
  from here. After a reboot the pane has a new id, so a delivery on a
  resumed reply is refused by the app: `m` fetches the reply again and finds
  its marks.
- **A mark on the whole block is not quoted.** The app stores a mark's words
  without Markdown, so the window compares them with the block's words the
  same way; only words marked inside a block are quoted beside it.

- **Signed, always.** Every call goes with your person's token alone, so the
  app records the mark and the delivery as yours (`author_basis: signed`). The
  writer token is never used for marks.
- **Offered as the app allows.** `m` and `D` show only for a reader whose
  `/api/identity/me` permissions hold them (`*` for an admin).
- **This machine only.** The routes act on the tmux of the app's machine, and
  a pane id names a pane on one machine. Marks are offered when the app is
  reached over loopback, where this browser's sessions are the app's.
- **Read before it is pasted.** `D` reads the review from the export route
  and delivers only what it showed. An app without that route answers 404 and
  the browser does not deliver.
- **Enter follows the permission.** Pressing Enter after the paste is its own
  permission (`tide_submit`). A reader who holds it has Enter pressed by
  default, as in the cockpit: the delivery window says "deliver and press
  Enter", and `s` switches it off for that delivery. Set
  `MIADI_CHRONICLE_SUBMIT_ON_DELIVER=off` (in the environment or the `--env`
  file) to start every delivery with Enter off. A reader without the
  permission is never offered it, and the window names the permission. The
  keys line says which of the two `D` will do. A guard refusal (`COMPOSING`,
  `BUSY`) pastes nothing and keeps the marks.

## Inquiries and the companion seat

Both show what would happen before anything does, and act only on `y`:
Enter never confirms, so a double press cannot start a seat or land a commit.

- **Inquiries** (`i`) are the room's Inquiries card
  (`GET /api/chronicle/episodes/{ref}/inquiry`): what the episode holds, and
  for a writer the shelf, newest first, `/` to filter (`?q=`). Enter on a
  shelf item asks for its thread (`owner/repo#number`, optional), posts a dry
  run and shows it in the card's words, with the copy's size and what the door
  noticed. `y` attaches: the door relates, copies, registers on the wheel and
  commits. A refused dry run offers nothing to confirm.
- **The companion seat** (`t`) is the cockpit's "Open Mia for this episode"
  (`POST /api/tide/companion`, jgwill/Miadi#714). The plan comes first: the
  session, tide's state, the listener, the commands and the starter prompt.
  `y` runs that plan, only when it would act (`create`, a re-arm that starts a
  listener or relaunches, `archive then create`); a seat already listening, a
  refusal or a pane running something else offer nothing. Archiving the
  running session is the person's word, so `A` asks for a new plan with it.
  The run takes up to a few minutes and ends with `tmux attach -t <session>`.
  The browser never types into the seat's pane; tide does, once it is idle.

## Talking circles

`c` opens the circles, from the episode in focus: the ceremonies held in it
that you may read, the circles gathered for it, the circles you sit in, then
the others. It is the web's `/circles` and `/ceremony/{id}` pages, through
their routes:

| where | key | does | route |
|---|---|---|---|
| circles | Enter | enter a ceremony, or a circle | `GET /api/circles`, `GET /api/chronicle/episodes/{ref}/wheel` |
| a circle | Enter, `n` | enter a ceremony; open one (kind, direction, and the episode it binds to) | `GET /api/circles/{id}`, `POST /api/circles/{id}/ceremonies` |
| a ceremony | Tab | its turns, or its diary | `GET /api/ceremony/{id}`, read again every 10 s |
| a ceremony | `s` | speak a turn | `POST /api/ceremony/{id}/turns` |
| a ceremony | `w` | witness the selected turn (not your own, once) | `POST …/turns/{turn}/witness` |
| a ceremony | `d` | write in the diary, in a phase and a kind | `POST /api/ceremony/{id}/diary` |
| a ceremony | `x` | close it, with what the circle learned | `POST /api/ceremony/{id}/close` |
| a ceremony | `e`, `o` | its episode; its pages | |

- **Each act is yours.** A turn, a witness, a diary entry, a close and a new
  ceremony go with `MIADI_PERSON_TOKEN` as the only bearer: those routes take
  the act from whoever the bearer is and refuse the writer token. Without a
  person token, `c` says what to set and sends nothing.
- **Offered as the page offers it.** Each key appears only when the app's
  `can` says the route would accept it from you now: a seat in the circle and
  the role's permission, an open ceremony, a facilitator to close.
- **A turn is a person's words.** It shows inside its ceremony to a reader the
  app lets read that ceremony, never in a list (jgwill/Miadi#680, D3). Its
  text passes the same sanitizer as every file.
- **Typing a turn.** Enter sends, Esc cancels. A paste arrives whole, line
  breaks kept. ↑↓ change a choice (a diary phase, a direction) and Tab moves
  between choices. Learnings for a close go one per line, or separated by
  ` | `.

## Safe to point at any chronicle

Chronicle files are written by many agents and people. Every string the
browser prints goes through one sanitizer: terminal escape sequences, control
characters and bidi overrides are removed, tabs are expanded, and only
http(s) and `file:` URLs without controls become links. A door opens through
the system opener only when it is a web page, or a folder or a text, document
or media file inside the chronicle; the opener and `rg` never inherit a token.

## Where each read comes from

The browser holds no chronicle rules of its own:

| what | from |
|---|---|
| the catalog, and each episode's theme, direction and arc | `@miadi/inquiry-weave` (`buildChronicleCatalog`, `readEpisode`) |
| an episode's summary, file list and file text | `@miadi/episode-vessel` |
| full-text search, and what `.miadiignore` hides | `@miadi/episode-vessel` (`searchVessels`) |
| references in a file: `miadi-chronicle:`, `miadi-ceremony:`, `miadi-circle:`, `{{ … }}` | `@miadi/inquiry-weave` (`findTextReferences`) |
| the doors, as OSC 8 links | `@miadi/inquiry-weave` (`resolveForTerminal`, `resolveWheelRefForTerminal`) |
| the five-stage proof | `@miadi/inquiry-weave` (`episodeDoorStatus`) |
| circles, ceremonies, turns and the diary | the Miadi app's circle routes, as the person; closings folded into what they close as the web folds them (`lib/ceremony-view.ts`) |

A ceremony or circle is read only through the app, as the person whose seat
it is. Ceremonies are private until their page sees the reader's seat, so
nothing is read from the wheel directly (jgwill/Miadi#680).

Readings are guesses from keywords in an episode's name and title, and an
episode with no keyword reads by its number's turn of the wheel. The detail
pane labels them "reading" for that reason.

## Actions

Every operation is an entry in one registry (`DEFAULT_ACTIONS`): a key, a
label, when it applies, and a function that calls the door that owns the
operation. The key bar is drawn from it. A host adds its own:

```tsx
import { render } from "ink"
import { App, type ChronicleAction } from "@miadi/chronicle-tui"

const mine: ChronicleAction = {
  id: "say-hello",
  key: "H",
  label: "hello",
  effect: "read",
  matches: (input) => input === "H",
  available: (context) => Boolean(context.episode),
  run: (context) => context.status(`hello from ${context.episode!.name}`),
}

render(<App root={process.env.MIADI_CHRONICLE_ROOT!} actions={[mine]} />)
```

An action that changes anything declares `effect: "write"` and calls the
existing door for it (the episode API, inquiry-weave, the ceremony routes),
never the files directly. A person's acts inside a ceremony (speak, witness,
the diary, close) are keys of its overlay, offered where the app's `can`
allows them.

Ref: jgwill/Miadi#706

<!-- {% endraw %} -->
