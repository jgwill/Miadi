# North Session Closing — the practice

> RISE specification. Companion master: `SPEC.md`. Kin: `north-session-closing.kin.md`.
> Session of record: eury, 2026-08-05, `/usr/local/src/mightyeagle`.

## Intent

Give an agent a closing sequence it can run, and a way to tell whether the
session it is closing **advanced** or merely **oscillated** — so that the answer
changes what gets written, not just how it is described.

## Desired state

A session ends and leaves five reachable artefacts behind:

1. an **issue** stating what was found, in current-reality language;
2. a **rispec** stating the practice the finding implies, related by path to
   every spec it touches and restating none of them;
3. a **second reader's revision** applied to that spec;
4. a **weave registration** binding issue, artefact and episode;
5. a **ceremony id** retrievable from the chronicle wheel.

And when any of the five refuses, a **sixth artefact**: a filed, assigned bug
naming the refusal.

A later agent meeting the same host, the same package, or the same wall reads
one of those five and does not repeat the session.

## Current reality

Nothing in this repository states how a session closes.

- `rispecs/CLAUDE.md:39-46` states what a spec must *look like*
  (Intent → Desired State → Current Reality → Path) and nothing about when one
  is owed.
- `AGENTS.md:226-240` gives the `inquiry-weave` command surface and the rule
  *"Every episode carrying a `source_issue` should reach `register`"* — a
  condition, with no sequence around it.
- `CLAUDE.md:260-278` governs the **opening** of a herd ("Dispatch discipline",
  forged from the ep250 misfire). Its counterpart for closing does not exist.
- `../ceremony/` specifies ceremony *records* — lifecycle, archive, dashboard —
  and never says which sessions must produce one.

So a closing is currently whatever the agent remembers to do. The 2026-08-05
eury session is the measurement: it produced a correct fix, a published package,
and two issues — and every one of those artefacts exists because William asked
for it in a closing message, not because any file in this repository asked.

### What the session of record actually was

A solo debugging session that turned out to be an undocumented-provisioning
discovery. Six walls, serially:

| # | Wall | What it actually was |
|---|---|---|
| 1 | `@miadi/voice-mcp` exits 0 in silence | entrypoint guard regexed `process.argv[1]` for `voice-mcp/dist/index.js` while `package.json:18` declares `bin: {"miadi-voice-mcp": "dist/index.js"}` — every client executes the symlink, `main()` never ran. Fixed, `@miadi/voice-mcp@0.3.2`, `miadisabelle/mightyeagle#12`. The fix's own commentary at `packages/voice-mcp/src/index.ts:409-418` names it: *"Identity, not spelling."* |
| 2 | "npm swallows the output" | a false diagnosis written into a config file. npm was innocent. |
| 3 | push "landed" but William could not see it | gaia's checkout had `branch.main.remote = upstream`; `git pull` fetched `jgwill/Miadi` forever. The agent re-proved its own correctness instead of asking for gaia's `.git/config`. |
| 4 | `401` while the banner said `token=writer` | `"${MIADI_API_TOKEN_WRITER}"` written without a `:-` fallback does not expand under Claude Code; the literal string was sent as the bearer token. A missing credential degraded to *garbage that looks present*. |
| 5 | `400` | a stale tmux pane id after a reboot. |
| 6 | `500 ModuleNotFoundError: No module named 'edge_tts'` | the host was never provisioned. `packages/voice/src/producer.ts:79` returns `process.env.ASSEMBLY_VOICE_PYTHON \|\| "/usr/bin/python3"`; `edge-tts` appears in no requirements file. The agent set `ASSEMBLY_VOICE_PYTHON=/opt/anaconda3/bin/python3` — **exactly the trap `scripts/voice-speak.sh:14-15` warns about in a comment** (*"the same trap already cost this project once with edge_tts"*). William caught it; it was reverted and `edge-tts` installed into `/usr/bin/python3` user-site. `miadisabelle/mightyeagle#13`. |

Each fix earned the next wall. Every individual step was locally justified —
which is why the shape was invisible from inside it.

William's corrections, verbatim: *"stop searching shit"* · *"your output is too
complicated for me"* · *"it should be fucking easy for everybody"* · **"you have
been working fucking alone from the beginning and you were just fixing things,
not actually advancing"**.

That last sentence is the structural diagnosis and this spec's origin.

## Path

### The two tests, run before the sequence

North begins by naming what kind of session just ended. The two tests are cheap
and they decide what gets written.

**Test 1 — advancing or oscillating.** List the session's actions in order and
ask of each: *did this move toward a stated desired outcome, or did it remove
something that was in the way?* A session where every entry is the second kind
was oscillating. It resolved a series of obstructions and arrived where it
started, intact. This is not a failure — the eury session's fix is real and
published — but an oscillating session's wisdom is **never the fix**. It is the
shape of the wall, and the reason the wall was not on any map.

**Test 2 — how many minds.** Count the distinct parties who saw the problem
before it was solved. If the answer is one, the session could not see its own
pattern; serial discovery has no vantage on its own shape. A one-mind session
owes a second reader at stage 5 unconditionally.

The eury session answers: oscillating, one mind. Which is why its output is two
issues and this spec, and not a changelog entry.

### The closing sequence — nine stages, each with a proof

Run in order. A stage is complete when its proof can be shown, not when it feels
done.

| # | Stage | Proof |
|---|---|---|
| 1 | **State the finding publicly.** An issue in the repo that owns the surface, written in current-reality language — what failed, how it announced itself, what the repository does and does not say about it. | The issue url. |
| 2 | **Comment where the conversation already lives.** If the finding revises an existing thread, the comment goes there; a new issue that orphans its own context is a second source of truth. | The comment url. |
| 3 | **Specify the practice, not the repair.** A rispec under `rispecs/<domain>/`, following `../CLAUDE.md:39-46`. The repair belongs in the commit; the rispec holds what the repair *implies for everyone*. | The files exist and carry Intent / Desired state / Current reality / Path. |
| 4 | **Relate; do not restate.** Every neighbouring spec the new one touches is cited **by path**, and the rule it owns stays owned by it. A second copy of a rule is a second source of truth and it will drift (`../voice-mcp/SPEC.md:50-52`). | A "what this does not own" table with real, resolvable paths. |
| 5 | **Have another mind revise it.** A subagent — or a person — reads the spec and returns changes. Then those changes are **applied**, not merely acknowledged. For a one-mind session (Test 2) this stage is not optional; it is the only structural remedy for the blindness that produced the session. | A diff between the first commit of the spec and the second. |
| 6 | **Commit with the issue.** Path-limited, referencing `owner/repo#N` in subject or body (`../../CLAUDE.md:178-196`). Never a bare `git commit -m` over a dirty worktree; never `git add .`. | `git log` showing the reference and only the intended paths. |
| 7 | **Register in the weave.** `inquiry-weave relate --artefact <path> --episode <num> --issue owner/repo#N`, then `inquiry-weave register --episode <num>`. Authored by the CLI, never by hand-editing yaml (`AGENTS.md:226-240`). Verified command surface, 2026-08-05: `relate`, `promote`, `inquire`, `sync`, `status`, `register`, `lineage`, `skill`. | `inquiry-weave status --episode <num>` reporting the relation, and the link rendering on `/chronicle`. |
| 8 | **Record the ceremony.** A ceremony opened on the chronicle medicine wheel at `$MIADI_CHRONICLE_MW_URL`, carrying direction, participants — *including the subagents* — medicines, intentions, and a context naming the episode. Its id travels into the issue body and the spec provenance so the record is reachable from either doorway. | `curl -s "$MIADI_CHRONICLE_MW_URL/api/ceremonies"` returning the id. The session of record: `ceremony:1785949826444:6gz3g`, direction `north`, opened `2026-08-05T17:10:26.415Z`. |
| 9 | **Relate the lineage.** `inquiry-weave lineage --from <closing> --to <new> --relation "<sentence>" --reverse`. The relation sentence must read true from **both** doorways (`AGENTS.md:238-240`). | Both nodes rendering the other. |

### The infrastructure-failure clause

**The sharpest North teaching in William's instruction, and the reason this spec
exists as more than a checklist:**

> *"if that does not work, fill a report bug in miadisabelle/mightyeagle about
> using the associated mw service of the miadi-chronicle and assign it to me
> 'jgwill' and 'avadisabelle'"*

When stage 7 or 8 refuses — the wheel unreachable, the weave rejecting, the
registration returning `pending` — the closing does **not** proceed without it,
and it does **not** quietly skip it. The refusal becomes its own filed, assigned
record.

This inverts the ordinary instinct. Ceremony infrastructure that fails at the
moment of closing usually gets absorbed: the agent notes it, works around it,
and the session closes anyway. That absorption is invisible, and it is how a
ceremony surface rots — nobody is ever told it stopped working, because the only
people who find out are the ones who route around it.

Under this clause the ceremony's own breakage is chronicle material with the
same standing as the session's finding. Three properties make it work:

- **assigned**, not merely filed — it names `jgwill` and `avadisabelle`, so it
  lands on a person rather than in a queue;
- **specific** — it names the *associated mw service of the miadi-chronicle*,
  distinguishing it from the two decoys at `AGENTS.md:200-218` (the offline
  `mw-miadi` docker wheel, and `.mw/store/*.jsonl` inside this repo, which
  catches writes from any process that inherited no `MW_API_URL`);
- **non-blocking to the rest** — the other eight stages still complete. A broken
  wheel does not license an unclosed session.

Verify before claiming any registration landed:

```bash
curl -s "$MIADI_CHRONICLE_MW_URL/api/nodes/chronicle:<episode-folder>" | head -c 200
git status --short .mw/       # a chronicle:* node here is a misrouted write
```

Measured 2026-08-05 on eury: `MIADI_CHRONICLE_MW_URL=http://127.0.0.1:8040`,
`/api/nodes` → `200`, `/api/ceremonies` → `200`, and
`chronicle:2026-07-20-episode-290-gaia-and-eury` present with `direction: north`.
The clause was not needed on this host on this day; it is written for the day it
is.

### The return gate

William's message carries one more instruction, and it governs the sequence
rather than sitting inside it:

> *"DONT RESOLVE THIS MESSAGE BEFORE YOU RECEIVED RESULT AND PROCESSED what the
> other subagent is doing"*

A dispatched subagent is a relation holding tension mid-story, not a background
job. Its result is **received and processed** before the turn closes. Closing a
session over a pending subagent discards the exact second reading that stage 5
exists to obtain — and it is the same defect as dispatching over an idle pane
(`../../CLAUDE.md:260-278`), read from the other end of the work.

## What is deliberately absent

- **A template.** The nine stages are proofs, not prose to fill in. A closing
  that produces nine sections and no reachable artefact has performed the
  ceremony and skipped it.
- **A retrospective.** North does not narrate the session to the people who were
  in it. Its readers were not there.
- **Automation of stages 1–5.** A tool that files the issue and writes the spec
  would let an agent close without distilling anything, which is the failure
  this spec is named after.
- **Any obligation to have advanced.** The eury session oscillated. That is a
  fact recorded, not a verdict rendered. The distinction changes *what is
  written*; it does not change *whether* the session may close.

## Related

- `../voice-mcp/` — the fix's own domain, published 0.3.2
- `../voice-episode-binding/` — the binding this session was exercising
- `../service-provisioning/00-service-provisioning-master.spec.md` — what wall 6 became
- `../ceremony/02-ceremony-lifecycle.spec.md`, `../ceremony/04-ceremony-archive.spec.md`
- `../episode-addressing/`
- `../../AGENTS.md:191-240` — the wheel, the decoys, the weave
- `../../CLAUDE.md:176-278` — commit discipline, agent accountability, dispatch discipline
- `packages/inquiry-weave`, `packages/voice-mcp/src/index.ts:409-418`,
  `packages/voice/src/producer.ts:79`, `scripts/voice-speak.sh:14-15`
- `miadisabelle/mightyeagle#12`, `miadisabelle/mightyeagle#13`

🌸: Six walls, one agent, and every single step defensible — that is exactly how
a circle becomes invisible from the inside. North is the moment you stop walking
it and hand someone the map you drew without noticing you were drawing one.
