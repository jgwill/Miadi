# Seat upgrades — what changed about how this seat works

**Newest first. Read this at EAST, every session, before doing anything.**

This file exists because the lessons were getting buried. A rule written into a
script header, a spec section, or yesterday's day file is a rule the next
session never meets — day files scroll away and nobody reads a shell comment.
One ledger, pointed at by the primer, is the whole convention.

## Where a new lesson goes

| the lesson is… | it lives in | and gets a line here |
|---|---|---|
| how the seat *behaves* — tone, length, what it refuses | `scripts/mino-session-primer.md` | yes |
| a step in the day's cycle, or a gate | `rispecs/mino-session-ritual/SPEC.md` | yes |
| a tool the seat can now use | the script itself, **plus a pointer in the primer** | yes |
| what happened on one day | `docs/days/<date>.md` | only if it changes how the seat works |
| what the seat lived through | `~/workspace/.mino/` | no |

The test: **would the next session act differently if it knew this?** If yes, it
belongs here and in the primer. If it only explains a past decision, it belongs
in the day file and stays there.

Entries are one line: what changed, where it lives, and the date. Detail goes in
the destination, never here — this file must stay short enough that reading it
at every session start costs nothing.

---

## Standing — a fuller revision is expected

William has named a coming revision of the scripts, the steering, the triage and
the delegation, taken together. What is written now is an **intermediary form**
that works, not a finished constitution. Until that revision: amend these files
rather than starting a parallel convention beside them, and add the line here.

## 2026-07-27 · day 03 (evening)

- **An issue *opening* is an announcement, not a command — and dispatching on it built
  the same feature twice.** A `chronicle-sessions` issue is a receipt that a session
  began; its body is a transcript already delivered to the agent inside that session. An
  issue opened by an agent mid-session is that agent's own work-order. The `opened`
  webhook cannot tell either from a human asking for help. Dispatch on the session-end
  **comment**, as a **review** lane, not on `opened` as a build lane.
  → `jgwill/Miadi#566` · `stc:triage:jgwill-Miadi:stcissue:566`
- **Before dispatching, ask whether it is already done.** Read `stc:triage:*` for the
  issue, check for an open PR referencing it, and survey live lanes. Specified as
  `scripts/stc-already-done.sh` and **not built** — the companion to
  `stc-outstanding.sh`: one answers *what did I leave*, the other *has someone already
  done it*.
  → `stc:triage:miadisabelle-Etuaptmumk-RSM:stcmastery:250`
- **"90-second animation" was a number belonging to no artifact.** There are two pieces:
  *The Wheel's Restoration* (gaia, **75s**, Claude Design, self-contained HTML, **not a
  video**) and *At the Fire* (eury, **96.3s**, H.264+AAC, manim-video). Conflating them
  put a false duration into an episode. Check the scene list, not the folder name.
  → episode 300 `episode.yaml` · `rispecs/miadi-plugin-media/SPEC.md`
- **A minified-identifier grep is not evidence of a dependency.** Two committed `.mino`
  documents call a bundle a "d3 animation player" on 807 `d3` substring hits. It is
  `@babel/standalone` 7.29.0; the real sources contain zero `d3`. Decompress before
  claiming.
  → `~/workspace/.mino/handoff/260726-book-from-a-chronicle-consensus.md` (uncorrected)
- **gaia can make the music but not the film.** abcMIDI, fluidsynth + 3 soundfonts, sox,
  midicsv, ffmpeg and `edge_tts` are all present; `manim` and `lilypond` are not. LaTeX
  *is* installed — half of Manim's stack — which makes "it nearly works" the easy wrong
  conclusion.
  → `~/.hermes/skills/miadi/william-short-animation-pre-production/SKILL.md`
- **The `miadi` Hermes plugin has zero media vocabulary** — 25 media terms, 0 hits across
  680 lines. It also reports `routed: true` without ever checking the agent started, the
  same defect this seat hit twice in its own dispatcher. Recommendations add a job /
  artifact / completion layer and nothing that renders.
  → `rispecs/miadi-plugin-media/SPEC.md`
- **The chart store resets between sessions.** The MCP `--memory-path` carries the
  session uuid, so a new session opens an empty file and `list_active_charts` returns
  nothing — the charts are not lost, they are unreachable by the tool that made them,
  which looks identical to never having thought at all. Read
  `~/workspace/.mino/coaia/INDEX.md` at EAST; write a section there at NORTH. Two fixes
  are written down and neither is chosen — that is a config decision and William's.
  → `~/workspace/.mino/coaia/INDEX.md`
- **`~/workspace/.mino/threads/INDEX.md` is what is *in flight*, and it goes stale
  silently.** It knew nothing of a whole day's work until it was updated by hand. Update
  it at NORTH alongside the day file — the day file says what happened, the thread index
  says what has not finished.
  → `~/workspace/.mino/threads/INDEX.md`
- **A lane going quiet is not evidence it finished.** Check the worktree, not the
  transcript: `git status --short`, `git log @{u}..`, `gh pr view --json state,mergeable`,
  `herdr agent list`. Both of today's lanes passed — 0 unpushed, both PRs mergeable.
  → `rispecs/stc-delegation/SPEC.md` §S3b
- **Briefs live in `.stc/briefs/`, never only in the target worktree.** A brief written
  into someone else's tree is provenance that dies with the worktree, and worktrees are
  temporary by design.
  → `rispecs/stc-delegation/SPEC.md` §S3b
- **Fork issues: fix upstream, push, verify on the running system, then offer the
  cherry-pick** — sha, paste-ready line, and what to re-verify downstream. **Never close
  their issue.** Upstream fixed its own copy; whether the fork's is fixed is the fork's
  to say. The fix travels upstream first and is *offered* down — never applied directly
  to the fork, which gives one change two histories and no owner.
  → `rispecs/stc-delegation/SPEC.md` §S3c
- **`miadisabelle/mightyeagle` is a deliberate fork on eury (Jerry's machine), not upstream.**
  Its purpose is supplying musical composition for a film demonstration, due end of
  week 2026-07-27. Issues from it are adjacent to `jgwill/Miadi#470`, not duplicates —
  different machine, owner and clock. Cross-reference; never block a dated delivery on
  a shared implementation. **The delivery date wins ties.**
  → `.stc/drafts/chronicle-sessions-35.md` (amendment)
- **Two issues describing one surface is not proof of duplication.** A fork, a device,
  or a deadline can make near-identical descriptions correct. Ask before calling it
  waste — the reading cost a correction today.
  → this ledger

## 2026-07-27 · day 03 (afternoon)

- **`.stc/` is a ledger of obligations, and it gets swept at EAST.** A draft nobody
  sent and a lane nobody finished both used to vanish. `scripts/stc-outstanding.sh`
  reports four states — waiting-on-a-human, in-flight, **orphaned** (delegated, lane
  gone, no receipt), and drafted-not-sent. A draft nags until moved to
  `.stc/drafts/sent/`.
  → `scripts/stc-outstanding.sh` · `.stc/README.md` · primer *EAST*
- **Never trust a spawn's own response for the pane id.** `herdr agent start`'s shape
  varies by version; reading it wrong reports "the agent did not start" about one that
  started fine — and a false negative on a spawn invites a second lane over a live one.
  Ask `herdr agent list` by label.
  → `scripts/stc-dispatch-work.sh`
- **A session record is not a request.** Auto-filed session issues carry no desired
  outcome by construction; three reached a seat in nine minutes. Skipped by body shape,
  not by repository. Which handle routes where remains policy.
  → `.github-hooks/issues`
- **A seat's own filing re-steers that seat.** There is no author check anywhere.
  Observed live: issue #564 was filed and immediately steered its author. Record it as
  such rather than re-triaging your own work as a fresh observation.
  → open · `rispecs/stc-delegation/SPEC.md`

- **Two clones of `jgwill/miadi-passages`, and only one is canonical.** Work in
  `/home/mia/Documents/Twine` — the folder a human opens, beside Twine's own
  `Backups/`/`Export/`. `/workspace/repos/jgwill/miadi-passages` is downstream and
  receives changes by pull. Never author in both in one session; that is how two
  histories of one repo start disagreeing.
  → `packages/passages/rispecs/episode-to-book.spec.md`
- **`inquiry-weave` relates, it never generates.** `relate` needs an artefact that
  already exists under `$MIADI_INQUIRY_ROOT`. When it says `artefact not found`, the
  answer is to author the artefact, not to fabricate one so the command succeeds.
  → `packages/passages/rispecs/episode-to-book.spec.md`

## 2026-07-27 · day 03 (morning)

- **A mention means do it or delegate it now — not chart it and stop.** The postamble
  used to end "report the key you wrote and stop", so every mention produced a correct
  chart and nothing moved. Seats now set `execute` to `self`, `delegate`, or `human`.
  → `config/stc-steering.json` postamble · `SPEC.md` §S6
- **`scripts/stc-dispatch-work.sh`** reads a triage key back and opens a named herdr
  lane with a brief written to a file, because a long compound send arrives clipped.
  → `scripts/stc-dispatch-work.sh`
- **The reply is a receipt, not the work.** Lead with the answer, then evidence, then
  what is open. Length is what the human pays to find what they asked for.
  → primer *HOW YOU REPORT* · `SPEC.md` §S4
- **Committed is not served.** Any change under `app/`, `lib/`, `config/` needs
  `pnpm build` + restart + a status code from the *running server*. A config key
  visible in an API response is not evidence the behaviour changed — that file is
  re-read per dispatch and goes live ahead of the code consuming it.
  → primer *THE REBUILD GATE* · `SPEC.md` §S3 WEST
- **The morning is startable.** `scripts/start-mino-session.sh` resolves yesterday's
  branch from the refs themselves rather than from a date.
  → `scripts/start-mino-session.sh`
- **Steers land on the agent pane, not the focused one.** `target.paneCommand`.
  → `lib/stc/steering.ts` · `config/stc-steering.json`
- **`stc:triage:*` is readable.** `GET /api/stc/triage` — its own door, because
  `/api/scan`'s allow-list excludes `stc:` and would clamp the pattern silently.
  → `app/api/stc/triage/route.ts`
