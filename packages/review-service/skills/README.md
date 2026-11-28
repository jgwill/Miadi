# The review skills have moved

The three Miadi review skills — `miadi-review`, `miadi-review-academic-fields`,
`miadi-review-internal-usage` — now live in **jgwill/dotagents**, under `skills/`.
This folder is no longer their location: their `SKILL.md` files were removed
from here on 2026-11-28.

- This repository: jgwill/Miadi#1117
- Receiving side: jgwill/dotagents#43 — PR jgwill/dotagents#44

## What remains here, for now

`miadi-review`'s `scripts/`, `examples/`, `tests/` and `cache/` are untouched.
Only the skill files themselves were removed.

## Continuity — an instruction for the factory

In the factory's checkouts, create a symbolic link for each skill's `SKILL.md`
at its former path under this folder, pointing to the skill's new home in the
dotagents checkout, so existing navigation keeps working.

Known references to the old path inside this repository, to repoint as the
links land:

- `scripts/fn_miadi.sh` — the `miadi-review-download-all` alias
- `lib/factory-review-workflow.ts` — workflow instructions that run
  `packages/review-service/skills/miadi-review/scripts/miadi_review.py`
- `.miadi/capabilities.jsonl` — the capabilities record
