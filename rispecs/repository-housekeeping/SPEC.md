# Repository housekeeping: specification

Drawn in `path-disposition.smdf.json`, listed by `repository-housekeeping.sysdf.json`. The repository names no capability for it yet.
It says what exists once the plan is carried out. The order and the decisions are in `plan.md`.

## 1. The register

One table, `register.md` in this folder, created with the first path that leaves. One line for each path:

| field | meaning |
|---|---|
| `path` | its place in jgwill/Miadi |
| `state` | a state of the drawing |
| `to` | the archive, or `owner/repo`, with the path there |
| `last commit` | the last commit of jgwill/Miadi that held it |
| `decided by`, `on` | the person and the date |
| `why` | one sentence |

A path that stays by decision has a line too, so that nobody asks again without a new reason.

## 2. The rules of a move

1. A person decided it, and the register names them.
2. Only tracked files are copied. Untracked and ignored files are listed by name first, and their owner is asked.
3. The copy is compared by checksum before the original leaves `main`.
4. The original leaves by a pull request that also corrects every citation of the path.
5. No open pull request writes in the path, or its author agreed.
6. The history of jgwill/Miadi is not rewritten.

## 3. A new repository

It is proposed when a content has a public, a life or a weight of its own, and the proposal names which. It starts from a copy, its README names jgwill/Miadi as its origin, and the register names it.

## 4. The measure

`research/index_weight.py` gives the bytes an index reads and a range of tokens. It is run after each phase and each month. The high end stays under 1,000,000.

## 5. It is reached when

- every entry at the root is explained by the README or by a line of the register
- every line of the register opens the content it names
- Context7 shows fewer than 1,000,000 tokens for the repository
- `git grep` finds no citation of a path that left, except in dated records
