# Repository Agent Contract

This file is the provider-neutral contract for agents working in this checkout.
Provider-specific files such as `CLAUDE.md`, `GEMINI.md`, and
`.github/copilot-instructions.md` may add detail, but they must not weaken these
rules.

## Active Branch Mission

Primary branch: `feat/miadi-agent-runtime-250`

The branch is stabilizing the Hermes-derived runtime boundary that becomes
Miadi-Agent:

- target identity: `miadi-agent`
- technical boundary: `runtime/hermes-agent`
- architecture: thin Miadi adapter, isolated replaceable runtime
- baseline: capability parity with Miadi-Code
- first concrete surface: launch contract, orchestration contract, and
  responsibility table

**Canonical component specs:**

| Component | Specification |
|-----------|---------------|
| **Runtime Boundary** | `/src/Miadi/rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` |
| **Miadi-Agent Identity** | `/src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md` |
| **Miadi-Agent Status** | `/src/Miadi/rispecs/miadi-code/miadi-agent/STATUS.md` |
| **Launch Contract** | `/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md` |
| **Orchestration Contract** | `/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` |
| **Responsibility Table** | `/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md` |
| **A2A Master Spec** | `/src/Miadi/rispecs/a2a/00-a2a-master.spec.md` |
| **A2A Runtime Extension** | `/src/Miadi/rispecs/a2a/05-miadi-agent-runtime-extension.spec.md` |
| **PDE Orchestration** | `/src/Miadi/rispecs/miadi-code/pde/pde-structural-thinking-automation.rispec.md` |
| **MAPE-K Architecture** | `/src/Miadi/rispecs/miadi-code/miadi-agent/ARCHITECTURE_MAPE-K.md` |

## GitHub Issue Anchors

Use these anchors when choosing commit and PR traceability:

- `jgwill/Miadi#250` - Hermes Agent runtime boundary
- `jgwill/Miadi#252` - Miadi-Agent rispec thread
- `jgwill/Miadi#254` - A2A runtime contract, fork policy, promotion path
- `jgwill/Miadi#258` - git sync safety around untracked files
- `jgwill/Miadi#263` and `jgwill/Miadi#264` - security review and reusable
  remediation orchestration
- `jgwill/Miadi#265` - Hermes Navigator v1 focus contract
- `jgwill/Miadi#239` - milestone-aware chart routing and PDE chain
  orchestration
- `jgwill/Miadi#261` - cross-instance collaboration / MiaClaw direction
- `jgwill/Miadi#262` - self-referential loops and deep-search survey
- `jgwill/Miadi#467` - package dependency truth rules after PR #465

No commit should land without an issue reference in the subject or body.

When unrelated work is already staged, never run a bare `git commit -m ...`.
Commit only the intended paths:

```bash
git commit path/to/file another/file -m "message #issue"
```

If an intended file is new and untracked, stage only that file first, then use
the path-limited commit. Do not use `git add .` when the worktree contains
unrelated changes.

## Accountability Rules

Agents are accountable for preserving user work.

Before any git operation that can hide, move, rewrite, or discard changes, run
`git status --short` and classify:

- staged tracked changes
- unstaged tracked changes
- untracked files
- conflicted or unmerged paths

Do not chain `git stash`, `cherry-pick`, `reset`, `pull`, `rebase`, or `push`
without checking status between steps. If a command changes the index, verify
that staged work is still staged and that unrelated unstaged work is still
present.

Never clean, delete, restore, or overwrite untracked files unless the user
explicitly names those files and asks for that operation. For sync behavior,
issue `#258` is the model: untracked files alone are not a destructive condition.

When recovering from mistakes, prefer non-destructive inspection first:

- `git status --short`
- `git stash list --date=local`
- `git reflog --date=local`
- `git fsck --unreachable --no-reflogs`

## CI Signal

`main` and every open PR display two failing checks that are known artifacts,
not code defects:

- **Vercel** deploy check — an external Vercel app that fails because CI and
  agents lack access to the maintainer's Vercel account.
- the github-actions **`build`** job of the GitHub-managed
  **`pages-build-deployment`** workflow — a Pages/account-access artifact.

`main` has no branch protection, so neither red ever blocks a merge. Agents must
not treat these as merge blockers or as evidence that a change is broken. Judge
correctness from package-level build and test instead:

```bash
cd packages/<pkg> && npm test
```

## Knowledge Inquiry

EURY/QMD is part of the intended Miadi-Agent capability surface. Use it when a
task depends on repository memory, cross-instance context, prior waves, or
knowledge outside the immediate checkout.

Preferred command:

```bash
QMD_LIMIT=4 ./scripts/whispering_inquiry.sh search "query terms" --line-numbers
```

Use `query` only when EURY has enough model capacity. If `query` fails with VRAM
or context allocation errors, fall back to `search`; do not keep retrying heavy
LLM modes.

Older wrapper:

```bash
./scripts/remote_qmd_query_eury.sh "query terms"
```

For substantial runtime, orchestration, or instruction updates, formulate
several explicit inquiries and record the useful findings in the final response
or a project artifact. For instruction work, ten focused inquiries is the
minimum research bar when the user asks for EURY grounding.

## Packages to Consume

| Package | Version | Purpose |
|---------|---------|---------|
| `@miadi/episodic-memory-schema` | 0.1.1 | Episodic memory types & JSON Schema for narrative state |
| `@miadi/a2a-contracts` | 0.1.1 | HAWK-inspired A2A v2 contract types |
| `@miadi/tide` | 0.1.4 | Typed client for ironsilk tide runtime |
| `@miadi/tide-contract` | 0.1.3 | Schema-first Tide API contract |
| `@miadi/hooks-core` | 0.4.0 | Hook taxonomy, event envelope, validators |

Consume from this checkout's `packages/*` workspace via pnpm workspace resolution.

Before adding or reviewing a package-to-package dependency, inspect the sibling
package directly from the consuming package's `../` directory:

```bash
for f in ../*/package.json; do node -e "const p=require(process.argv[1]); console.log(p.name, p.version)" "$f"; done
```

Use the real package name and scope from the sibling manifest. Do not leave
masked or fictional scopes such as `@******/...` in `package.json`, source,
tests, examples, or README files. For local workspace packages, prefer
`workspace:*` unless the issue explicitly requires testing a published version.
Any package manifest change must update `pnpm-lock.yaml` and include install,
build, and test verification, or record the exact blocker.

## Runtime Boundaries

Miadi platform code owns routing, issue/spec traceability, persistence, product
state, and launch policy.

`runtime/hermes-agent` owns runtime bootstrap, lifecycle, provider dispatch,
session continuity, logs, traces, and artifact manifests.

Provider shims own CLI/API invocation details and capability declarations.

`miadi-orchestration-kit` owns reusable recipes, parity rules, handoff templates,
and cross-provider workflow composition.

Do not let Miadi routes become a hidden runtime. Do not let provider-specific
behavior leak into product persistence. Do not promote A2A from historical
reference to production substrate without a fresh contract and validation.

### Data roots — two roots, two purposes, never conflated

- `MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle` — the episode
  ledger. Episodes live here (defined in `.env`; global definition planned).
- `CONDUCTOR_SESSION_ROOT=/src/_sessiondata` — conductor receipts: board
  snapshots and TerminalEventContract JSONL per session (e.g. the ep141 herd
  round-trip receipts). Not an episode store.

### The chronicle medicine wheel — one wheel, named explicitly

Episode nodes, ceremonies, and inquiry-weaves belong to **one** medicine wheel:

- `MIADI_CHRONICLE_MW_URL=http://127.0.0.1:8040` — the ilex wheel, reached over
  the ssh tunnel started from `miadisabelle/gmtermux/scripts`. `MW_API_URL`
  defaults to it; set both when spawning a lane so a missing env cannot
  silently redirect a write.

Two decoys exist and are **not** the chronicle wheel:

- the docker wheel `mw-miadi` / `mw.tail3b11eb.ts.net` driven from
  `/src/Miadi/.mw` (the `MW_*` vars in this repo's `.env` describe *that*
  container — image, cert dir, tailscale host — not a write target). **Offline
  since 2026-07-29:** the container is exited and there is no `tailscale serve`
  config, so that hostname answers nothing. A run that still inherits it now
  fails loudly instead of quietly writing to the wrong wheel — an improvement,
  but the failures look like broken code, so fix the env rather than the test.
  Long-running processes (herdr, tmux panes, MCP stdio servers) started before
  the cutover still carry `MW_API_URL=https://mw.tail3b11eb.ts.net` in their
  inherited environment; `bash_env_common` no longer exports it, but only a
  relaunch picks that up. Check with
  `tr '\0' '\n' < /proc/<pid>/environ | grep MW_API_URL` before blaming a repo;
- `.mw/store/*.jsonl` **inside this repo**. That is the jsonl storage provider
  catching writes when a process inherits no `MW_API_URL`. Episode nodes
  appearing in a `git diff` of `.mw/store/nodes.jsonl` are misrouted writes,
  not records. Re-POST them to the chronicle wheel and revert the file — a
  store rewrite there can drop an unrelated node on its way in.

Verify before claiming a registration landed:

```bash
curl -s "$MIADI_CHRONICLE_MW_URL/api/nodes/chronicle:<episode-folder>" | head -c 200
```

### inquiry-weave — relate, do not copy

Episode ↔ artefact ↔ issue relations are authored with the `inquiry-weave` CLI,
never by hand-editing yaml or by pasting content between vessels:

```bash
inquiry-weave status   --episode <num>                  # what is woven, what is stale
inquiry-weave relate   --artefact <name|path> --episode <num> --issue owner/repo#N
inquiry-weave register --episode <num> [--dry-run]      # push weaves to the chronicle wheel
inquiry-weave lineage  --from <num> --to <num> --relation "<sentence>" --reverse --dry-run
```

Every episode carrying a `source_issue` should reach `register`. A lineage
relation sentence must read true from **both** doorways, and the proof is the
link rendering on the `/chronicle` surface — not the yaml edit.

## Multi-Host Discipline
* **STATUS:** I did not really followed these branches bellow to the letter but agents might consider that in merging as mostly now works on gaia was used.
Use host-local working branches where practical:

- `gaia` -> `feat/miadi-agent-runtime-250-gaia`
- `as` -> `feat/miadi-agent-runtime-250-as`
- `eury` -> `feat/miadi-agent-runtime-250-eury`

The canonical branch is `feat/miadi-agent-runtime-250`; the `as` host is the
consolidator. Avoid multiple hosts pushing unrelated work directly to the
canonical branch.

## Security

For security work, keep exploit details out of public issue bodies. Put detailed
analysis in local/private review artifacts and reference the high-level tracking
issue, currently `#263` and follow-up orchestration issue `#264`.

----

## `BRANCHES.md`
* Contains branches for adequate navigation during this major refactoring


