---
name: medicine-wheel-upstream-delivery
description: >-
  The whole loop when Miadi work needs a change in a consumed @medicine-wheel/* package (jgwill/medicine-wheel) — issue in THAT repo first, commit with its reference, publish a suite patch, verify the registry, bump Miadi, deploy 3335, and upgrade the ilex wheel yourself with mw-fw-upgrade.sh. Load BEFORE editing /workspace/repos/jgwill/medicine-wheel from a Miadi task, before publishing any @medicine-wheel/* version, or before bumping @medicine-wheel/* in Miadi. Also load before jgwill/medicine-wheel would import any @miadi/* package: it never does, shared code moves into the wheel and Miadi re-exports it. Triggers on "medicine-wheel package", "@medicine-wheel/client", "community-identity", "publish a patch", "bump @medicine-wheel", "upgrade ilex", "mw-fw-upgrade", "share code with the wheel", "@miadi in medicine-wheel".
---

# Medicine Wheel upstream delivery — from a Miadi need to a running wheel

Earned 2026-09-21 (suite 0.15.1, jgwill/medicine-wheel#141). A Miadi feature
needed two new reads in `@medicine-wheel/client` and a new field in
`@medicine-wheel/community-identity`. The code was right. Three things were not:

1. The suite was committed and **published before any issue existed in
   jgwill/medicine-wheel**. The commits pointed only at `jgwill/Miadi#647`. The
   human had to open #141 themselves, and the two pushed commits had to be
   rewritten with a force-push to carry it.
2. The **ilex wheel was left for the human** to upgrade. They will not. It is
   part of the work.
3. Nothing told the next instance any of this.

Wheel logic belongs in the packages, not in Miadi (Guillaume, 2026-09-18). So
every Miadi task that touches the wheel's shape runs this loop. Run it in
order, and do not stop before step 8.

## The direction: Miadi consumes the wheel, never the reverse

Earned 2026-10-20 (suite 0.25.0, jgwill/medicine-wheel#166). The Episodes tab
was asked to take the code it shares with Miadi out of `packages/episode-*`
into a medicine-wheel package. Instead the agent made jgwill/medicine-wheel
depend on `@miadi/episode-vessel` and wrote "the wheel only consumes them" into
jgwill/medicine-wheel#153. Reversing it meant moving two packages and
republishing both repos.

The academic field is **software architecture**: in a layered architecture a
foundation layer never imports from a layer that consumes it (the dependency
rule). Robert C. Martin's package design principles say the same thing as the
Acyclic Dependencies Principle and the Stable Dependencies Principle: a package
depends only on packages more stable than itself. Parnas's modular design
(information hiding) is why that matters. A foundation coupled to a consumer's
release cycle breaks when the consumer changes.

In Miadi Factory:

- `@medicine-wheel/*` is the foundation. No `package.json` in
  jgwill/medicine-wheel names an `@miadi/*` package, in `dependencies` or
  `devDependencies`.
- When the wheel and Miadi need the same code, it moves into
  jgwill/medicine-wheel `src/<package>` and is published as
  `@medicine-wheel/<package>`. If Miadi already published it under `@miadi/*`,
  that package becomes a re-export with the same entry points, so its
  consumers keep their imports. `@miadi/episode-vessel` 0.5.0 and
  `@miadi/episode-ui` 0.7.0 are the worked example.
- Before step 2, run
  `grep -rn '"@miadi/' /workspace/repos/jgwill/medicine-wheel/{package.json,src/*/package.json,mcp/package.json}`.
  Any hit is this mistake, already made.

This is how the work done for the Episode UI reaches the community: as a
foundation package any host can take, not as a Miadi internal the wheel
borrows.

## The loop

**1. Issue first, in the repo you are about to change.** Search
`gh issue list -R jgwill/medicine-wheel --search "<topic>"`. If none fits,
load `structural-issue-authoring` and create one. If the human already opened
one, edit that. Every later commit carries it.

**2. Change + tests upstream.** The checkout is `/workspace/repos/jgwill/medicine-wheel`.
Tests live in `tests/<package>.test.ts`. Run `npx vitest run tests/<file>`, and
`cd src/<pkg> && npx tsc --noEmit -p .`. Update the package README when the API grows.
Commit with a pathspec (the tree carries the human's STC files):

```bash
git commit -m "<pkg>: <what now exists> #N" -m "…" -m "Ref: jgwill/medicine-wheel#N" -m "Ref: jgwill/Miadi#M" -- <your files>
```

**3. Release per `RELEASING.md`, capturing every log** (`pipeline-masks-the-exit`).
Before 0.15.5 the MCP tests used the HTTP store whenever the shell exported `MW_API_URL`,
and a release run wrote six test ceremonies to the chronicle wheel (2026-09-24,
jgwill/medicine-wheel#146). `vitest.config.ts` now pins them to the local store. Check that
line still exists before you run the suite:

```bash
node scripts/bump-versions.mjs patch && node scripts/sync-versions.mjs
npm run build:packages > $LOG/build.log 2>&1; echo build=$?
npm run build:cli      > $LOG/cli.log   2>&1; echo cli=$?
npx vitest run         > $LOG/test.log  2>&1; echo test=$?; grep -E "Test Files|Tests " $LOG/test.log
npm run publish:dry    > $LOG/dry.log   2>&1; echo dry=$?
npm run publish:all    > $LOG/pub.log   2>&1; echo pub=$?; grep -c "^+ @medicine-wheel" $LOG/pub.log
npm run release:commit                    # commits "chore: release vX.Y.Z" — no reference yet
git commit --amend -m "chore: release vX.Y.Z #N" -m "Ref: jgwill/medicine-wheel#N"   # still unpushed: amend is free here
git push origin main
```

After the push, never rewrite that history. ilex pulls `--ff-only`. A rewrite
after ilex pulled strands its checkout.

**4. The registry, not the exit code.** A package shows up minutes after
`publish:all` reports success. Loop until every package Miadi consumes has the version:

```bash
cd /a/src/Miadi-18
for p in $(node -e "const d=require('./package.json').dependencies;console.log(Object.keys(d).filter(k=>k.startsWith('@medicine-wheel/')).map(k=>k.split('/')[1]).join(' '))"); do
  curl -s "https://registry.npmjs.org/@medicine-wheel%2F$p" | python3 -c "import json,sys;j=json.load(sys.stdin);print('$p', 'ok' if 'X.Y.Z' in j['versions'] else 'MISSING')"
done
```

**5. Miadi consumes it.** Only the root `package.json` names `@medicine-wheel/*`.
Move every range together (`^X.Y.Z`), `pnpm install`, then check
`node_modules/@medicine-wheel/<pkg>/package.json` versions. The scope is
excluded from pnpm's cooldown by pattern (`miadi-service-ops`), so do not pin.
`npx tsc --noEmit -p tsconfig.json` (Next's build ignores type errors), filtered
to your files. Commit `package.json` + `pnpm-lock.yaml` with your code, with a pathspec,
referencing both issues. Push.

**6. Deploy where the human looks.** Port 3335, per `miadi-service-ops`: verify in
dev mode (`scripts/ops/miadi-mode.sh dev`), then `scripts/ops/miadi-mode.sh prod`
(it builds before it restarts). State what untracked files ship.

**7. Upgrade the ilex wheel yourself, after the registry shows the new `app` and `mcp`.**
The script builds first and checks `npm view @medicine-wheel/app@<version>`
last. Started too early, it builds for minutes and then fails at the global install.

ilex is the chronicle medicine wheel
(`$MIADI_CHRONICLE_MW_URL` from gaia: ilex's tailnet address, jgwill/Miadi#1279). Its upgrade script sits in ilex's
`$HOME` and pulls, builds, installs the global app and MCP, restarts, and verifies:

```bash
ssh ilex '~/scripts/mw-fw-upgrade.sh --dry-run'        # read: behind N, ff-only, nothing changed
ssh ilex 'cd ~ && nohup setsid ./scripts/mw-fw-upgrade.sh > ~/.cache/miadi-workbench/upgrade-$(date +%y%m%d%H%M).out 2>&1 < /dev/null &'
ssh ilex 'tail -5 ~/.cache/miadi-workbench/upgrade-*.out'   # poll; the build takes minutes on Termux
```

Detach it with `nohup setsid`. A foreground ssh that drops kills the build
halfway. The ssh call that launches it may hang until its timeout, but the
process survives. Wait on the log line, not on the process:
`ssh ilex 'grep -c "Upgrade complete" ~/.cache/miadi-workbench/upgrade-*.out'`.
A `pgrep -f mw-fw-upgrade.sh` sent through `ssh '…'` matches its own shell and
never reports the job gone (2026-09-21). Done means the log ends with
`Upgrade complete`, `Medicine Wheel: X.Y.Z @ <sha>`, and here:

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:8040/api/nodes   # 200; /health is 404 by design
ssh ilex 'npm ls -g --depth=0 | grep medicine-wheel'                      # app X.Y.Z, mcp 4.Y.Z
```

On failure, report the phase the script names and its log path. Do not patch
ilex by hand.

Then run `scripts/ops/miadi-delivery.sh` (`miadi-factory-delivery`) before step 8: it moves the kit
plugins' wheel pin and the global CLIs that still run the old suite.

**8. Close the upstream issue's checklist** with the evidence (commit SHAs, test
counts, registry check, ilex versions) in its Action Steps. The issue is where
jgwill/medicine-wheel's people see that the release reached the wheel.

## What this does not cover

- Publishing `@miadi/*` from `packages/`: `miadi-package-truth` and `packages/AGENTS.md`.
- The chronicle wheel's data, decoys, misrouted writes: `chronicle-medicine-wheel`.
- Force-push: only on the human's word, and never after ilex has pulled.
