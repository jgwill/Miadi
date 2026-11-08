---
name: inquiry-weave
description: Use when work must create, relate, sync, register, or lineage an inquiry artefact with a Miadi Chronicle episode and GitHub issue. Operate the relation without authoring the inquiry itself.
license: MIT
compatibility: Requires the inquiry-weave CLI from @miadi/inquiry-weave.
metadata:
  author: Guillaume D. Isabelle
  package: "@miadi/inquiry-weave"
  role: relation-operator
  kin:
    - chronicle-reference
    - inquiry-weave-audit
    - miaco
    - passages
allowed-tools: Bash(inquiry-weave:*)
---

# inquiry-weave — relation operator

Use this skill when the end result is not “a file was copied” but **the same inquiry is legible from its three identities**:

- inquiry artefact — authoritative inquiry content;
- GitHub issue — public/work coordination anchor;
- Chronicle episode — narrative vessel and relation surface.

`inquiry-weave` owns the relation and its projection. It **never invents or writes the substance of an inquiry**.

## Orientation

Before mutating anything:

```bash
inquiry-weave --help
inquiry-weave status --episode <episode> --json
```

Prefer exact episode folder names when a number is ambiguous. `ep<NNN>`, bare numbers, and paths may be accepted by current builds; do not hand-roll resolution after the CLI rejects a canonical form until the installed-build question has been checked by `inquiry-weave-audit`.

## Choose the gesture

| Desired change | Gesture |
|---|---|
| Existing artefact ↔ existing episode | `relate` |
| Existing artefact becomes part of a new/existing episode | `promote` |
| Create an empty inquiry vessel beside an episode | `inquire` |
| Refresh episode snapshot from authoritative artefact | `sync` |
| Project woven relation to medicine-wheel | `register` |
| Author episode ↔ episode narrative relation | `lineage` |
| Ask what is related without writing | `status` |

## Safety law — preview first

Every mutation begins with the same command plus `--dry-run` when the verb supports mutation:

```bash
inquiry-weave relate --artefact <path> --episode <ref> --issue owner/repo#N --dry-run
inquiry-weave sync --episode <ref> --all --dry-run
inquiry-weave register --episode <ref> --dry-run
```

A dry run is a contract: it must not alter IAIP, Chronicle, GitHub, or medicine-wheel state. If observation contradicts that, stop the ceremony and use `inquiry-weave-audit`; do not normalize the mutation as expected behavior.

## Three-identity weave

```bash
inquiry-weave relate \
  --artefact <name-or-path> \
  --episode <ref> \
  --issue owner/repo#N \
  --dry-run
```

Read the preview. Then repeat without `--dry-run`.

After the relation exists:

```bash
inquiry-weave sync --episode <ref> --all
inquiry-weave register --episode <ref>
inquiry-weave status --episode <ref> --json
```

The artefact-side `.weave.yaml` and episode-side `inquiry/weave.yaml` are relation records. The artefact tree remains the inquiry system-of-record; episode content is a one-way snapshot.

## Lineage — both shores

A narrative edge is not complete merely because one YAML block exists.

```bash
inquiry-weave lineage \
  --from <episode-ref> \
  --to <episode-ref> \
  --relation "one sentence naming what flows between the rooms" \
  --kind relates-to \
  --reverse \
  --dry-run
```

Then perform the same command live. By default the current CLI also projects the relation to medicine-wheel. `--no-wheel` is an explicit exception, never an invisible default.

A good relation sentence remains true when read from the other doorway. `continues-from` expresses succession; `relates-to` expresses kinship without claiming succession.

## Never substitute implementation for outcome

Do not declare success because:

- `.weave.yaml` exists;
- `episode.yaml` contains lineage;
- a POST returned success;
- `sync` copied files;
- a route returned HTTP 200.

Those are mechanisms. The outcome is that the relation can be **resolved and independently observed**. Hand the final proof to `inquiry-weave-audit`.

## Kin

- `chronicle-reference` — turn `miadi-chronicle:` identity into the doors a human or agent can actually open.
- `inquiry-weave-audit` — distinguish “written”, “projected”, “served”, “fresh”, and “installed build capable of this contract”.
- `miaco` — decompose and understand before relation work when the inquiry itself is not yet structurally clear.
- `passages` / `mkepisode` — owns episode vessel birth; inquiry-weave relates what grows there.
