---
name: inquiry-weave-audit
description: Use when an inquiry-weave operation must be proven end-to-end, when CLI behavior disagrees with docs, or when disk, Chronicle, medicine-wheel, npm, and the installed binary may have drifted apart.
license: MIT
compatibility: Designed for jgwill/Miadi and the published @miadi/inquiry-weave CLI.
metadata:
  author: Guillaume D. Isabelle
  package: "@miadi/inquiry-weave"
  role: truth-auditor
  kin:
    - inquiry-weave
    - chronicle-reference
---

# inquiry-weave-audit — prove the weave, do not infer it

Use this skill after relation work, before a confident “done”, or whenever a command says something that contradicts the observed Chronicle.

The audit distinguishes five states that are easy to collapse accidentally:

1. **written** — relation metadata exists on disk;
2. **synced** — episode snapshot matches the artefact tree;
3. **projected** — medicine-wheel carries the relation/node/edge;
4. **served** — the resolver/surface can retrieve the intended identity;
5. **fresh-capable** — the installed CLI actually implements the contract the skill is asking it to perform.

No earlier state proves a later one.

## 1. Measure the binary before blaming the input

Never encode a package version in prose as “current”. Measure both sides at the time of work:

```bash
npm list -g @miadi/inquiry-weave --depth=0
npm view @miadi/inquiry-weave version
inquiry-weave --help
```

If the repository checkout matters too:

```bash
node -p "require('./packages/inquiry-weave/package.json').version"
```

When the installed CLI rejects a documented canonical form or lacks a documented verb, treat **version/capability drift as a hypothesis before declaring the user's episode or reference invalid**.

Do not silently upgrade during an audit unless the task explicitly authorizes environment mutation. Report the measured mismatch and the capability it explains.

## 2. Prove the relation record

```bash
inquiry-weave status --episode <ref> --json
```

Inspect the returned relation, artefact existence, sync state, diagnostics, and ambiguity. A successful episode-directory resolution is not sufficient evidence that `episode.yaml` exists or is healthy; directory identity and manifest identity are separate questions.

When a manifest is absent or unreadable, name that state. Do not translate it into “episode not found” or “healthy episode”.

## 3. Prove synchronization independently

For every woven artefact expected to be current:

```bash
inquiry-weave sync --episode <ref> --all --dry-run
```

A true no-op preview is evidence that the snapshot is already current. A proposed copy/update is evidence of drift, not a reason to call the old snapshot current.

If a dry run mutates state, that is a package defect: record it and stop relying on dry-run as proof until the installed build is corrected.

## 4. Prove projection, including the stranded case

A relation already present in `episode.yaml` or `weave.yaml` may still be absent from medicine-wheel. “Already present” on disk must never short-circuit projection verification.

For inquiry weaves:

```bash
inquiry-weave register --episode <ref> --dry-run
```

For lineage, repeat the exact intended relation in dry-run mode without `--no-wheel` and inspect the wheel outcome. The important stranded case is **manifest-present + wheel-edge-missing**; repair should project the missing edge rather than answer “already present” and stop.

## 5. Prove resolution through the discriminating path

```bash
inquiry-weave resolve "miadi-chronicle:<ref>" --verify --json
```

Use the resolver's wheel verification for existence claims. Do not use a generic Chronicle/forgewright page returning HTTP 200 as proof; client routing can make nonexistent names look reachable.

For artifact references, also verify that the resolved `path` or artifact destination corresponds to the requested registered segment rather than merely the episode folder.

## 6. Catalog-level contradictions

When the problem may be systemic rather than one episode:

```bash
inquiry-weave catalog --json
inquiry-weave stories --json
```

Read diagnostics as findings, especially:

- episode-number collisions;
- unsafe artifact paths;
- unreadable manifests;
- stories with no episode number;
- ambiguous story-to-episode links.

Do not “repair” an ambiguity by taking the first match. Ambiguity is a refusal state until identity is made exact.

## 7. Final receipt

A completed audit should be able to answer, separately:

```text
installed-build: measured / capability present-or-missing
record:          present / missing / malformed / ambiguous
sync:            in-sync / drifted / unknown
wheel:           projected / pending / missing / explicitly skipped
resolve:         verified / unresolved / misleading-page-only
```

Only call the weave complete when the states required by the task are independently proven.

## Failure posture

Prefer a named unknown over a confident substitute. The package's relational promise is not that every subsystem is always available; it is that absence, drift, ambiguity, and pending projection remain legible instead of being collapsed into success.
