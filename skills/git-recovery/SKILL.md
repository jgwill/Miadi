---
name: git-recovery
description: Non-destructive recovery of lost staged, stashed, or committed git work. Load when staged changes disappeared, a stash is missing, a reset/rebase/pull went wrong, or any work seems lost after a git operation. Triggers on "lost my changes", "stash disappeared", "recover staged work", "reflog", "git fsck", "where did my commit go".
---

# Git recovery — inspect before acting

Extracted whole from `AGENTS.md` (*Accountability Rules*, recovery commands)
and `CLAUDE.md` (*Agent accountability*, recovery commands) on 2026-08-03. The
accountability rules themselves (status classification, no chained operations,
untracked-file protection) remain resident in `AGENTS.md` — this skill carries
the recovery procedure.

## When recovering from mistakes, prefer non-destructive inspection first

When recovering lost staged work, inspect before acting:

```bash
git status --short
git stash list --date=local
git reflog --date=local
git fsck --unreachable --no-reflogs
```

Read what these show before running anything that changes state. Every recovery
candidate found (a stash entry, a reflog position, an unreachable blob/commit)
can be examined read-only — `git stash show -p stash@{n}`, `git show <hash>`,
`git cat-file -p <hash>` — and recovered additively (`git stash branch`,
`git cherry-pick`, writing a blob out to a new file) without discarding
anything else.

The standing rules this procedure serves (from `AGENTS.md` → *Accountability
Rules*): agents are accountable for preserving user work; never clean, delete,
restore, or overwrite untracked files unless the user explicitly names those
files and asks for that operation; issue `jgwill/Miadi#258` is the model —
untracked files alone are not a destructive condition.
