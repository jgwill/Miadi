# What jgwill/Miadi keeps, and where the rest goes

A plan for a person to read. Issue: jgwill/Miadi#1505. Written 2026-12-30 from commit `b0a334ac`.
**Nothing has been moved.** Every path below carries a recommendation, and Guillaume decides.

How to read a claim: `[S1]` points to the source at the end of this file. **HYPOTHESIS** marks what nobody has verified, with what would settle it.

## In one minute

1. On 2026-12-22 Guillaume prepared a command that moves `journal miadi-chronicle archives drop experiments` out of the repository, for two reasons: the community should be able to read and trust it, and Context7 says it holds too many tokens to refresh. [S1]
2. The move serves the first reason. It hardly changes the second: those five paths are 4.7% of what Context7 reads, because `archives` and `miadi-chronicle` are already excluded. [S3] [S4]
3. Four things decide the index, counted in bytes: two imported HTML designs (31.3%), `rispecs/` (29.2%), `foundations/` (15.6%) and `packages/` (12.4%). [S4]
4. So the plan does both. It moves the paths for the reader, and it says what the index is for.
5. Phase 1 can start as soon as this plan is presented. It moves no file and needs no ruling.

## Where things stand

**The repository.** The root shows 92 entries, 50 of them folders. [S5] The history reachable from `main` packs to 154.7 MB: `foundations/` is 66.4 MB of it and `.mia/` 35.0 MB. [S6] Moving a path clears the page a visitor sees. It does not make a clone smaller, and it does not take anything out of the public history.

**Context7.** Its record says 3,455,860 tokens from 1,172 pages and 13,993,360 bytes, read at commit `1d0c10be` on 2026-12-06. [S2] Its documentation says that a public library above 1 million tokens cannot be refreshed by hand, and that a library of this rank is refreshed by itself after 45 days when somebody asks for it. [S7] The next automatic refresh is therefore possible from 2027-01-20. On 2026-09-20 the title of jgwill/Miadi#655 gave 1,872,007 tokens. If both figures count the same thing, the index grew by 85% in 77 days, although exclusions were added on that first day. One cleanup does not hold by itself.

**What the script can and cannot say.** `research/index_weight.py` applies the library's own exclusions to a commit. On the commit Context7 read, it finds 14,212,448 bytes where Context7 says 13,993,360, which is 1.6% more. [S4] Bytes are therefore well known. Tokens are not: Context7 does not say how a page becomes tokens, and the largest HTML design is 99.5% embedded pictures. [S4] Each figure in tokens below is a range. The low end counts every byte the same, and the high end supposes that HTML gives none. **HYPOTHESIS**, settled by the first refresh after phase 1.

| if this leaves the index | bytes left | tokens, estimated | under 1 million |
|---|---:|---:|---|
| nothing, today | 15,220,895 | 3.76 to 3.82 million | no |
| the five paths of the command | 14,502,493 | 3.58 to 3.81 million | no |
| all ten paths Guillaume named | 14,321,317 | 3.54 to 3.74 million | no |
| the two HTML designs only | 10,449,575 | 2.58 to 3.82 million | no |
| the ten paths, both designs, `foundations/` and `rispecs/` | 3,418,286 | 0.84 to 1.29 million | not assured |
| everything except `docs/`, `packages/`, `skills/` and the root README | 2,253,664 | 0.56 to 0.84 million | **yes, in both estimates** |

All rows: [S4].

## The ten paths Guillaume named

| path | what it holds | tracked size | share of the index | last change | recommendation | why |
|---|---|---:|---:|---|---|---|
| `journal` | 2 session diaries | 8 KB | 0.1% | 2026-11-16 | **move to the archive** | no file cites it [S8] |
| `miadi-chronicle` | 1 README that calls itself "historical evidence only" | 1 KB | excluded | 2026-09-20 | **move to the archive** | the chronicle lives in `/srv/miadi/episodes` (AGENTS.md, Data roots) |
| `archives` | 147 files of past phases | 712 KB | excluded | 2026-12-18 | **move to the archive** | already set apart. 6 files cite it, among them `rispecs/README.md`, whose links must change [S8] |
| `drop` | 2 imported HTML designs and a note | 681 KB | 4.5% | 2026-10-02 | **move to the archive** | no file cites it [S8]. Its note says that what is dropped there "would become features", so the next design needs a named place |
| `experiments` | 8 files on service continuity | 30 KB | 0.2% | 2026-11-08 | **stay for now** | `rispecs/service-continuity` links to it, and draft jgwill/Miadi#862 adds a folder there [S8] [S9] |
| `stories` | 97 files, one large story and its sessions | 2.3 MB | excluded | 2026-10-04 | **archive elsewhere, after a reading** | 32 files cite it, draft jgwill/Miadi#173 adds to it [S8] [S9], and session records need a person's reading before they are published again (jgwill/Miadi#661) |
| `plugins` | 2 Claude Code plugins | 32 KB | 0.1% | 2026-08-15 | **move to jgwill/miadi-orchestration-kit** | that repository holds the plugins [S10]. `scripts/stc-dispatch-work.sh:155` starts workers with one of them and changes in the same step |
| `etc` | 11 MCP configurations | 6 KB | none | 2026-09-30 | **stay** | `scripts/fn_miadi.sh` and `scripts/mwsrv-manager.sh` name its files [S8], and jgwill/Miadi#1128 adds to it [S9] |
| `android` | 15 specification files for five apps | 57 KB | 0.4% | 2026-09-22 | **a repository of its own** | see N1 |
| `mcp_server` | the first MCP server | 483 KB | 0.8% | 2026-10-02 | **archive elsewhere, once replaced** | it is still published as `@miadi/mcp` 1.5.0, with 294 downloads from 2026-11-30 to 2026-12-29 [S11]. It is a workspace member, `tests/security-hardening-657.test.cjs` loads it, and jgwill/Miadi#1003 changes it [S9]. **HYPOTHESIS**: `@miadi/connector` and `@miadi/voice-mcp` cover its tools. A comparison of the tool lists settles it |

Sizes, shares and dates: [S4] [S5].

## Contents that could form a new repository

Guillaume asked for this on 2026-12-30 and gave the Android applications as the example. None of these names is taken on GitHub. [S12]

### N1 `jgwill/miadi-android`, from `./android`

- **Who it is for:** people who use a phone, and people who build for Android.
- **Life of its own:** application versions, signing and store releases do not follow the web platform's deployments.
- **Weight:** 57 KB. Weight is not a reason here.
- **What exists:** specifications for five applications (analyst, architect, keeper, operator, storyteller), and no Kotlin, Gradle or manifest file. [S5] Of the 29 API paths they name, 26 have a route in `app/api` today and 3 do not. [S8]
- **When:** phase 4, when Guillaume names the first application to build. The repository starts with these specifications. Until then the folder stays, so that nobody meets an empty repository.

### N2 `jgwill/miadi-foundations`, from `./foundations`

- **Who it is for:** researchers, and every repository that reads the packets.
- **Life of its own:** it is already published alone, as `@miadi/foundations` 0.1.38, with its own release script and workflow. [S11]
- **Weight:** 69.7 MB, 43% of the packed history and 15.6% of the index. [S4] [S6] Three media files of one packet are 65.1 MB of it. [S6]
- **What it asks:** the build runs `packages/foundations/scripts/bundle.mjs` on this folder, and jgwill/Miadi#1136, jgwill/Miadi#980 and jgwill/Miadi#542 write in it. [S8] [S9] The app would read the published package instead.
- **When:** phase 4, after the archive exists. It becomes a Context7 library of its own, as jgwill/llms-txt already is with 334,164 tokens. [S2]

### N3 `jgwill/miadi-code`, from `./miadi-code`

- **Who it is for:** people who use the agent in a terminal.
- **Life of its own:** a package with its own version, `@miadi/code` 0.1.5 here and 0.1.4 on npm, last modified 2026-03-05. It is outside the pnpm workspace. [S11]
- **Weight:** 821 KB, 1.1% of the index. [S4]
- **When:** phase 4, last. The other possible place is `packages/`. Its use since March is not known. **HYPOTHESIS**: nobody relies on it today. The download count and the people who run it settle it.

**Looked at, and no new repository recommended:** `mcp_server` (it is being replaced), `stories` (it needs a reading first), `plugins` (its home exists).

## Other old contents the git history raises

Each line is a recommendation to settle, and none is in phase 1. "Last change" leaves aside the 13 commits of 100 files or more, which touch everything at once. [S6]

| code | path | signal | recommendation |
|---|---|---|---|
| H1 | `app/drop` | one HTML file of 4.1 MB, 26.9% of the index, one commit on 2026-10-21 (jgwill/Miadi#843), no code cites it [S4] [S8] | archive, with `drop` |
| H2 | `.mia` | 803 files, 39.9 MB. 359 screenshots are 37.3 MB of it. Second in the history with 35.0 MB. Last change 2026-12-15 [S6] | archive the pictures, keep the texts |
| H3 | three media files in `foundations/ai-native-terminal-multiplexer-integration-layer/sources/` | 65.1 MB, one commit on 2026-06-21, 63.9 MB of the packed history [S6] | media storage, with N2 |
| H4 | `samples` | 142 files, 4.9 MB of webhook payloads and logs. Last change 2025-12-16. No code cites it [S6] [S8] | archive, after the reading jgwill/Miadi#661 asks for |
| H5 | `rispecs/edgehub-ava` | 646 KB, 4.2% of the index. Its `agent-system/STATUS.md` says "THIS SYSTEM NEVER WORKED SATISFACTORILY" [S4] | archive `agent-system`, keep the rest until its specifications are read again |
| H6 | `.hermes` | 169 KB, 1.1% of the index. Plans of April and May 2026 for the runtime that `runtime/hermes-agent` now holds (AGENTS.md, Runtime Boundaries) [S4] [S6] | archive |
| H7 | `book` | 23 work ledgers of 2025, 134 KB. Last change 2025-10-09 [S6] | archive |
| H8 | `_.md`, `COORDINATION_MerryPoppingParasol.md`, `.mcp.json.DISABLED`, `requirements.txt`, `medias` | a terminal recording of 124 KB, and four files unchanged since 2025-10-24 to 2026-01-22 [S6] | archive |
| H9 | `.tushell`, `.ava-echo` | diaries that end on 2026-04-27 and 2026-04-29 [S6] | archive. `.miette` was written until 2026-11-03 and stays |
| H10 | `scripts/LAUNCH`, `.kherix` | launch scripts of past sessions, last on 2026-06-04, and one commit of 2026-07-30 [S6] | archive |

## The phases

### Phase 1: right after this plan is presented

No file moves, and no ruling is needed.

| order | who | action | done when |
|---|---|---|---|
| A1 | session | Add `drop` to `excludeFolders` in `context7.json`, which covers `drop/` and `app/drop/`. Add `_archived_*.md` and `.agents/archived-skills`, which the library already applies and the file does not say [S2] | the change is on `main` before 2027-01-20 |
| A2 | session | List by name the untracked and ignored files inside the ten paths. There were 32 entries on 2026-12-30, among them a private environment file [S5] | the list is on jgwill/Miadi#1505, with names only |
| A3 | session | Rehearse the move on a local branch nobody merges: take out the paths recommended for the archive, run the tests and the build, list each citation that breaks | the result is on jgwill/Miadi#1505 |
| A4 | session | Take the film's "before" pictures (see The film). They cannot be taken after phase 2 | the pictures are kept on gaia, and jgwill/Miadi#1505 says where |
| A5 | Iggy | Verify the pull request and the issue on GitHub, and bring D1 to D6 to Guillaume | his answers are in `STATUS.md`, written by the session |
| A6 | session | Read the Context7 record after its next refresh | the new count is in `STATUS.md`, and the right estimate is known |

Guillaume has nothing to do in phase 1 except read.

### Phase 2: the paths he rules out leave

Needs D2 and D3. Session, one pull request per destination.

1. Copy each path, with its place in the tree, to `/srv/miadi/archives/from-repository-Miadi`. The folder exists and is empty. [S5]
2. Compare checksums, then remove the path from `main` in the pull request.
3. Write its line in the register (`SPEC.md`), and correct the citations.

### Phase 3: the archive becomes a repository

Needs phase 2 and D3. The session creates it under `/srv/git`, which jgwill/Miadi#646 backs up, and commits what phase 2 brought.

### Phase 4: new repositories

Needs D4. N2, then N1 when its first application is named, then N3. The model is miadisabelle/asterion, which was born in this repository and has its own today. [S10] `plugins` goes to its existing home here.

### Phase 5: the older contents, and upkeep

Needs D6. The candidates H1 to H10 follow the steps of phase 2. The measure of `research/index_weight.py` is repeated each month, and a result above 1 million opens the question again.

## Decisions

### D1 What should Context7 answer about?

- **O1** `docs`, `packages` and `skills` only: what a person needs to use Miadi. 0.56 to 0.84 million tokens.
- **O2** everything except `rispecs`, `foundations` and the paths that leave. 0.84 to 1.29 million.
- **O3** O1 and `foundations`. 1.14 to 1.75 million.

**Recommended: O1**, and a library of its own for `foundations` when N2 exists. It is the only choice under 1 million in both estimates. Its cost: Context7 stops answering from `rispecs` and `foundations`, so the rules in `context7.json` that describe them change too.

### D2 Do the ten recommendations hold, path by path?

The table above is the proposal. `journal`, `miadi-chronicle`, `archives` and `drop` can leave first, because no open pull request touches them. [S9]

### D3 Where does the archive live, and under which name?

**Recommended:** `/srv/git/jgwill/miadi-archive.git`, beside `episodes.git` and `mw-data.git` [S5], private to the host. It starts from a copy. The older history of each path stays in jgwill/Miadi, and the register names the last commit that held it.

### D4 Which of N1, N2 and N3 become repositories, and are they public?

**Recommended:** N2 and N1 public, N3 after its use is known.

### D5 Does the public history stay as it is?

**Recommended: yes.** 39 pull requests are open, and 194 worktrees on gaia and 500 remote branches rest on it. [S9] A rewrite belongs to jgwill/Miadi#661, which already asks for it to be coordinated apart. Its benefit would be a clone about 100 MB smaller, from H2 and H3.

### D6 Which of H1 to H10 leave?

The table above is the proposal.

## What could go wrong

- **R1** Public pages disappear. `docs.miadi.jgwill.com` publishes pages of `journal`, `experiments`, `android` and `drop` today. [S13] A page someone linked to answers 404 after the move.
- **R2** A move by `mv` carries files git does not know, among them a private environment file in `mcp_server`. A2 lists them first, and phase 2 copies tracked files only.
- **R3** A path that left `main` is still public in the history. The move is not a way to withdraw something.
- **R4** The index grows again. Phase 5 repeats the measure.

## The film: what Miadi keeps

It is not made in this session. This is what someone needs to make it.

**Its question:** what does Miadi keep, and where does the rest go?

**In a sentence:** a newcomer opens the repository and meets everything at once, then sees each thing go where it can be found, and opens a repository that shows what it is.

**Form:** about 100 seconds, one voice, captions, music written for it. The skill `film-of-the-day` of the `miadi-film` plugin makes this form from one folder, and gaia has the tools. [S14] The film lives in a Chronicle episode, private until Guillaume opens it.

| scene | seconds | what is said | what is shown | images it needs |
|---|---:|---|---|---|
| 1 The door | 12 | Someone hears about Miadi and opens its repository. | the GitHub page, scrolling through 92 entries | capture of the page, wide and phone (A4) |
| 2 Before | 20 | The present and the past stand side by side. | the names light up in groups: what runs, what is remembered, what was tried | list of root entries with size and last change (A4, from [S5]) |
| 3 The weight | 18 | An index reads all of it, and two designs weigh more than all the specifications. | the shares of the index as areas, then the Context7 page with its count | drawing from `index_weight.py --top`, capture of the Context7 page (A4) |
| 4 The move | 24 | Each thing leaves with a line that says where it went. | paths travel to the archive, to the kit and to a new repository, and the register fills | drawing from the register, or from the D2 table before phase 2 |
| 5 After | 16 | What stays says what Miadi is. | the same page, shorter | drawn, with "proposed" on the picture. After phase 2, a capture replaces it |
| 6 The upkeep | 10 | And each month, someone looks again. | the measure, repeated, and the question returns | drawing of the measure over time: 2026-09-20, 2026-12-06, and the next one |

The sentence of scene 3 is true in bytes: 31.3% against 29.2%. [S4] If the count of A6 shows otherwise in tokens, the sentence changes.

**To make it:** `film.mjs new`, write the words, `voice`, `plan`, `music`, `draw`, `join`, `check`. A version made before phase 2 shows where we would go. A second one, after phase 3, can show what happened.

## How the neighbours are concerned

| repository | relation | source |
|---|---|---|
| jgwill/miadi-orchestration-kit | the agent-host side of the factory. It receives `plugins` | [S10] |
| jgwill/smcraft | the drawing loom. The state machine of this plan is in its format. Nothing moves there | [S10] |
| jgwill/medicine-wheel | `mw-repomap` reads what each repository provides. The rows of a moved path are stated again | [S10] |
| miadisabelle/asterion | born here, now a repository of its own: the model for N1 to N3 | [S10] |
| jgwill/llms-txt | guidance with its own Context7 library: the model for N2 in the index | [S2] [S10] |

## Sources

All read on 2026-12-30 on gaia, on commit `b0a334ac` of `main` unless said otherwise. Confidence and limits: `06-source-ledger.md`.

- **S1** Guillaume's draft command of 2026-12-22, kept by `tide drafts` under `mctgo-2612221630-archives-miadi-t8-2612232217`
- **S2** https://context7.com/jgwill/miadi, record kept in `research/context7-record-261230.json`. For jgwill/llms-txt, https://context7.com/jgwill/llms-txt
- **S3** `context7.json`, last changed by `613ecf64` on 2026-09-20 (jgwill/Miadi#655)
- **S4** `python3 rispecs/repository-housekeeping/research/index_weight.py --ref b0a334ac`, with `--top`, `--without` and `--only`
- **S5** `git ls-tree -r -l`, `git log -1 --format=%cs -- <path>`, `git status --short --ignored -- <paths>`, `ls /srv/miadi/archives/from-repository-Miadi /srv/git/jgwill`
- **S6** `git rev-list --objects origin/main | git cat-file --batch-check='%(objecttype) %(objectsize:disk) %(rest)'`, summed by path, and `git log --name-only`
- **S7** https://context7.com/docs/library-updates and https://context7.com/docs/library-owners
- **S8** `git grep` of each path outside itself, without `.pde`, `.mia`, `.coaia`, `archives` and `STCISSUE.md`. For Android, each `/api/…` path against the `route.ts` files
- **S9** `gh pr list` and `gh pr diff --name-only` on the 39 open pull requests, `git worktree list`, `git branch -r`
- **S10** `gh repo view <repository> --json description`
- **S11** `npm view` for `@miadi/mcp`, `@miadi/foundations` and `@miadi/code`, https://api.npmjs.org/downloads/point/last-month/@miadi/mcp, `pnpm-workspace.yaml`
- **S12** `gh repo view` answers "Could not resolve" for the three names
- **S13** `curl` on one page of each folder: 200 for `journal`, `experiments`, `android` and `drop`, 404 for `archives` and `mcp_server`
- **S14** `miadi-film check` on gaia, and `claude/miadi-film/skills/film-of-the-day/SKILL.md` in jgwill/miadi-orchestration-kit
