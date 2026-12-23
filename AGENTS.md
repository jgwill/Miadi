# Repository Agent Contract

This file is the one instruction file for agents working in `jgwill/Miadi`
(canonical checkout `/a/src/Miadi`, a symlink to `/a/src/Miadi-18`). Claude
Code loads it through the `cc-plugin-agents-md` plugin, which
`/etc/claude-code/managed-settings.json` sets to load AGENTS.md beside
CLAUDE.md. Do not create a `CLAUDE.md` here. Provider-specific files such as
`GEMINI.md` and `.github/copilot-instructions.md` may add detail, but they must
not weaken these rules.

## What this repository is

jgwill/Miadi is a relational software factory: film-media as knowledge
practice, with the chronicle (/srv/miadi/episodes/miadi-chronicle) as its
episodic memory system. Every contract below exists to keep that identity
buildable. Relations to sibling repos live in KINSHIP.md; the coordination
ground is /workspace/JGWILL.md (jgwill/workspace).

## Choosing what to read — the read gate and the decision models

A seat started in this factory loads neither the orchestration kit's plugins nor their skills, so a large job (an issue carrying a rispec, several candidate files) is not read by appetite:

- **Context selection** — the skill `miadi-weaverbird-context-selection` (jgwill/dotagents, `skills/miadi-weaverbird-context-selection/SKILL.md`): name the next decision, list candidate paths by name, send the uncertain ones to the Jev read gate (`claude/miadi-witness/scripts/read-gate.mjs` in jgwill/miadi-orchestration-kit), act on its verdicts (read / skim / skip / ask), and record a contrary ruling in `~/.miadi/decisions/read-gate.jsonl`.
- **Decisions that recur** — the companion's models in the kit (`claude/mia-episode-companion/decisions/`): `companion-next-act.dmdf.json`, `open-question.dmdf.json` (who should decide), `who-does-the-job.dmdf.json` (assigning a job). Run them with `smcx decide` (that folder's README gives dry-run, execution and replay); every run lands in `~/.miadi/decisions/<model>.jsonl`, and acting against an outcome takes a ruling line in the same ledger.

These are Episode 587's yield, maintained upstream in the kit and in dotagents — recheck them there when a verdict or a command changes, rather than copying them here.

### Component Specs

Status: outdated. Every path below exists (checked 2026-10-02), but the content
predates the current platform. Re-specify and revalidate from reality before
relying on one. Cleaning or upgrading this table is open work.

| Component | Specification |
|-----------|---------------|
| **Runtime Boundary** | `/a/src/Miadi/rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` |
| **Miadi-Agent Identity** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md` |
| **Miadi-Agent Status** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/STATUS.md` |
| **Launch Contract** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md` |
| **Orchestration Contract** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` |
| **Responsibility Table** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md` |
| **A2A Master Spec** | `/a/src/Miadi/rispecs/a2a/00-a2a-master.spec.md` |
| **A2A Runtime Extension** | `/a/src/Miadi/rispecs/a2a/05-miadi-agent-runtime-extension.spec.md` |
| **PDE Orchestration** | `/a/src/Miadi/rispecs/miadi-code/pde/pde-structural-thinking-automation.rispec.md` |
| **MAPE-K Architecture** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/ARCHITECTURE_MAPE-K.md` |

## Git Discipline

Every commit references its GitHub issue: the subject contains `#<number>`, the
body contains `Ref: jgwill/Miadi#<number>`, or both. No commit lands without
issue traceability.

When unrelated work is already staged, never run a bare `git commit -m ...`.
Commit only the intended paths:

```bash
git commit path/to/file another/file -m "message #issue"
```

If an intended path is a new untracked file, stage only that file first. Do not
use `git add .` in a dirty worktree.

Normal fetch config includes all branches:

```bash
git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'
```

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

(The `git-recovery` skill in `skills/git-recovery/` carries the same commands
with the recovery procedure.)

## CI and Deploy Signal

`main` and every open PR display two failing checks that are known artifacts,
not code defects: the external **Vercel** deploy check and the **`build`** job
of the GitHub-managed `pages-build-deployment` workflow. `main` has no branch
protection, so neither red ever blocks a merge; do not treat them as merge
blockers or as evidence a change is broken. Judge correctness from
`cd packages/<pkg> && npm test` instead.

Vercel blocks production deploys with `TEAM_ACCESS_REQUIRED` when the commit
author is not a team member. The project stays on Vercel's free plan, which
cannot add other users. This is known and accepted. Do not report a blocked
Vercel production deploy, in CI or from the CLI.

The review service (`packages/review-service/app`) is not deployed from this
repository. It is a v0 project: v0 deploys it, and its code arrives here as a
zip. Never deploy it; write the change it needs as a v0 prompt. The rule is in
`packages/review-service/AGENTS.md`.

## Prototypes and where each part is hosted

`.miadi/capabilities.jsonl` names what this repository provides (packages, CLIs,
skills, decisions, apps), each with its stage, what it achieves, where it is
hosted and the episodes that hold it. Before changing a folder, read its row:
`mw-repomap capabilities show .` prints them, and a row at stage `prototype`
says how a change reaches it. A row whose hosting names `authoredIn` is written
elsewhere: an edit to its folder here is lost at the next import, so do what
its `change` says. A new prototype gets its row with
`mw-repomap capabilities state app/<name> --path <folder> --stage prototype …`
(jgwill/Miadi#1059).

## Service and Port 3335

Port `3335` is the single public surface and where Guillaume looks. Dev and
prod contend for it, one occupant at a time. Since 2026-12-02 a prod build runs
in a clean checkout of HEAD (`/a/ws/jgwill/Miadi/3335-build`), so only committed
work ships; the refresh lists the uncommitted paths it leaves out, and
`--in-place` ships them (jgwill/Miadi#1178).

The daily dependency refresh, pnpm cooldown rules, and service lifecycle live
in the `miadi-service-ops` skill (`skills/miadi-service-ops/`). The scripts are
in `scripts/ops/`; read `scripts/ops/README.md` before touching the service.

## Knowledge Inquiry

EURY/QMD is offline and has not produced useful results. Do not route inquiry
through it. Whether Honcho can take that role is undecided.

## Packages to Consume

Consume first-party packages from this checkout's `packages/*` workspace via
pnpm workspace resolution. Before adding or reviewing any package-to-package
dependency, load the `miadi-package-truth` skill (`skills/miadi-package-truth/`)
— real names from sibling manifests, no masked scopes, `workspace:*` preference,
lockfile and verification rules.

### Foundations packets

After committing a new or changed `foundations/<topic>/` packet, run
`node packages/foundations/scripts/release.mjs` so `@miadi/foundations` carries
it. Rule and CI path: `foundations/AGENTS.md` (jgwill/Miadi#547).

## Runtime Boundaries

Miadi platform code owns routing, issue/spec traceability, persistence, product
state, and launch policy. `runtime/hermes-agent` owns runtime bootstrap,
lifecycle, provider dispatch, session continuity, logs, traces, and artifact
manifests. Provider shims own CLI/API invocation details and capability
declarations. The `jgwill/miadi-orchestration-kit` repository owns reusable
recipes, parity rules, handoff templates, and cross-provider workflow
composition. Check it for existing work before building orchestration here.
It is checked out at `$MIADI_ORCHESTRATION_KIT_ROOT`
(`/workspace/repos/jgwill/miadi-orchestration-kit`), plugins under `claude/`,
skills under `skills/`. Go there directly; never `find /` for it.

Do not let Miadi routes become a hidden runtime. Do not let provider-specific
behavior leak into product persistence. Do not promote A2A from historical
reference to production substrate without a fresh contract and validation.

### Data roots and the chronicle medicine wheel

Do not conflate these roots.

- `MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle` — the episode ledger;
  episodes are born and live here.
- `MIADI_STUDIO_DIR=/srv/miadi/episodes/miadi-studio` — the composition studio:
  one shelf per agent, `<agent>/<slug>` (`aureon/ava002`). A composition is
  addressed by that ref, never by an absolute path — a path recorded on the
  Android device resolves on that device and nowhere else (jgwill/Miadi#622).
  `@miadi/musical-composition-to-episode` resolves refs and reads the composition↔episode
  link in both directions; `/chronicle/<episode>` renders it.
- `CONDUCTOR_SESSION_ROOT=/src/_sessiondata` — conductor receipts; not an episode store.
- `MIADI_CHRONICLE_MW_URL` — the **one** chronicle medicine wheel, on ilex,
  read directly at ilex's tailnet address. The host's value is set once in
  `/etc/miadi/miadi.env`, and `miadi-config get MIADI_CHRONICLE_MW_URL` prints
  it (jgwill/Miadi#1279). `MW_API_URL` defaults to it. `127.0.0.1:8040` is a
  fallback forward. Never write the wheel as a `tail3b11eb` hostname: the
  closing guards refuse it. How to change the value and what to restart:
  `skills/chronicle-medicine-wheel`.

`/srv/miadi` and `/srv/git` are archived daily to `/g/miadi-backups` and weekly to
Dropbox by `scripts/ops/miadi-data-backup.sh`. When that data is lost or damaged,
follow `scripts/ops/DISASTER-RECOVERY.md` before changing anything (jgwill/Miadi#646).

Before writing or verifying any episode node, ceremony, or inquiry-weave, load
the `chronicle-medicine-wheel` skill (`skills/chronicle-medicine-wheel/`) — it
carries the two decoy wheels, misrouted-write repair, and the inquiry-weave
relation rules.

## Dispatch Discipline

Spawning is the **last** step, never the first. Before writing any mission
brief or launching any lane, load the `dispatch-discipline` skill
(the server plugin `miadi-chronicle-episode-kit` carries it, and its text is
`$MIADI_ORCHESTRATION_KIT_ROOT/skills/dispatch-discipline/SKILL.md`). The survey,
brief obligations, and follow-up are there.

## Security

For security work, keep exploit details out of public issue bodies. Put detailed
analysis in local/private review artifacts and reference the high-level tracking
issue, currently `#263` and follow-up orchestration issue `#264`.

## What to Avoid

- Do not collapse runtime code into random app folders.
- Do not treat old broad repo prose as more authoritative than the active
  rispecs and branch plans.
- Do not treat `.github/copilot-instructions.md`, `GEMINI.md`, or old nested
  agent files as more current than this file.

## Repo skills index

When selecting files for a mission, use `~/.agents/skills/miadi-weaverbird-context-selection/SKILL.md`. When finding or publishing a repository capability, use `~/.agents/skills/miadi-relational-git-repository-map/SKILL.md`. Both are maintained in jgwill/dotagents.

| skill | load when |
|---|---|
| `skills/miadi-submodules` | before moving a submodule pointer or a `runtime/*.miadi-pin`, syncing a fork the factory runs, or deciding where our change to someone else's code lives; every run updates the skill (jgwill/Miadi#1107) |
| `skills/miadi-hosts` | before answering about a Miadi site, a sign-in, a token or a companion on another machine, and before moving work between jgwill/Miadi and the fork miadisabelle/mightyeagle: which host you are on (gaia, eury, ilex) and how the two factories relate |
| `skills/miadi-ui-signature` | before writing or changing any interface (page, card, row, button, bar, artifact page): the signature, and the UI gate the Stop hook runs (`scripts/ui-gate/`) |
| `skills/miadi-package-truth` | before touching any `packages/*/package.json` dependency |
| `skills/miadi-service-ops` | refreshing deps, restarting, rebuilding, touching `scripts/ops/` |
| `skills/chronicle-medicine-wheel` | writing episode nodes, weaving inquiries, any medicine-wheel work |
| `skills/git-recovery` | staged/stashed work seems lost |
| `skills/medicine-wheel-upstream-delivery` | Miadi work needs a change in a consumed `@medicine-wheel/*` package: issue upstream first, publish, bump, deploy 3335, upgrade ilex (`mw-fw-upgrade.sh`) |
| `skills/miadi-factory-delivery` | after any publish (npm, PyPI, apt): `scripts/ops/miadi-delivery.sh` carries it to :3335, the kit plugins' MCP pins, global CLIs, the ilex wheel, the tide daemon and the apt hosts, and lists what is held (jgwill/Miadi#724) |
| `skills/chronicle-episode-kit-plugin` | publishing `@miadi/inquiry-weave`, `@miadi/voice-mcp` or `@medicine-wheel/mcp`, editing the kit plugin's `.mcp.json`, moving `MWCV`, or an agent lacks the chronicle's MCP tools |
| `skills/miadi-python-env` | before running any python in the Miadi ecosystem: resolves the interpreter and makes a fallback visible |
| `skills/miadi-annotation-ownership` | Tide, chronicle-tui marks, tan, or apt annotation work: trace the shared backend and avoid retired Gaia runtime paths |
| `skills/deep-research-foundations` | creating or maintaining a `foundations/<topic>/` packet |
| `skills/deep-research` | multi-agent research that produces a research document, not a quick lookup |
| `skills/miadi-pde-lineage` | before changing miaco's decompose/settle, `@miadi/pde-core`, `@miadi/pde-ui`, `app/pde`, `lib/pde` or the milestone chain: the three decomposition lineages, the phases, the held decisions, the settle loop (jgwill/Miadi#1081) |
| `skills/discrepancy-becomes-skill` | what was asked and what was done disagree: turn the discrepancy into a skill in the same turn |
| `skills/miadi-pages-build` | GitHub Pages or Jekyll failures, changing `_config.yml`, or adding Markdown with literal Liquid delimiters to the public documentation |
| `skills/open-issues-before-change` | before changing a function or file: open the issues the kin file cites and search open issues for the names you change (jgwill/Miadi#1156 held the answer the code then contradicted) |
| `skills/software-development/swarm-conductor` | coordinating a multi-pane agent swarm across herdr and tmux |
| `skills/software-development/miadi-python-typescript-parity-rise` | evolving a feature that has a Python parity route and a TypeScript app surface |
| `skills/creative/miadi-narrative-clustering-314` | jgwill/Miadi#314 narrative clustering, Story Forms, Story Beats |

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

---
examples of useless details to remove from output
---
# 01
```
🧠: My reply already says the version bumps and the article were not written in this session; they only shipped because the build includes what is on disk.
```

---
FUTURE actions for Identity of Miadi Factory
---
## Its own Github handle 'miadifactory' for some github actions and owning some action
* `MIADI_FACTORY_GITHUB_USER` and `MIADI_FACTORY_GITHUB_TOKEN` were created for the account miadi@sanctuaireagentique.com (same that we send email from, alias of miadi@jgwill.com)
* **status:** done for the Factory's identity, ahead for its GitHub actions (2026-10-28, jgwill/Miadi#867, f566a4df). Done: the Factory is a person on the chronicle wheel, `node:agent:1793203576790:qed8et` "Miadi Factory" (miadi@sanctuaireagentique.com, GitHub `miadifactory`), named to a host by `MIADI_FACTORY_PERSON`; the writer token with no person acts as it, and it holds every episode Root Circle. Ahead: no app code calls GitHub with `MIADI_FACTORY_GITHUB_TOKEN` yet, and that token's scopes are wider than a factory account needs. Why it was asked: some agents are wondering who owns some actions, shall not always be 'Guillaume' as admin but something at the factory level, a service-level access or something

## Calendar events and live timeline of Miadi Factory's actions
* Would also be a calendar within miadi@sanctuaireagentique.com when we will plan events relating to actions and what we'd do in the factory.
* **status & Intent:** ahead, nothing started (2026-10-28); the Factory's seat on the wheel now carries miadi@sanctuaireagentique.com, the account this calendar would live in; intent to work with calendar events with the STC process that needs discussion and potential adjustments on how Delaying resolution will be applied with a planned calendar events that will be well designed in time.  Would sync with an Event that we would create in Facebook page to post activities as we resolve the narrative of what is happenning (the public facing of what we expesose would be on the Wall of The Event matching what we maintain in our calendar and invite our users who desires it. ; we would need to consider extending the user's / agent's profile to contains a potential relation to Google ACcount (or it might not be needed)...
* * We would have to think about a sets of events that we compose from what is hapenning inside the factory, have a broker for potentially publishing inside of it as well as having them available in my Author's desk (expecting that by having them on my Author's Desk, I will relate to them for Fiction Writing which will give them values for being used for the Event Wall...



