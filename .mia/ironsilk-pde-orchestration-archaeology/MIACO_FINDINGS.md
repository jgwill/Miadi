# `miaco` Findings

## Confirmed

`miaco skill --help` is available and reports:

```text
Usage: miaco skill <show|install> [options]
Commands:
  show
  install [options]
```

The local install command succeeded:

```text
miaco skill install --yes
```

Installed artifacts:

- `.agents/skills/miaco/SKILL.md`
- `.agents/skills/miaco/references/install-and-environment.md`
- `.agents/skills/miaco/references/pde-workflow.md`
- `.claude/skills/miaco` symlink

## Bug Candidate

Command:

```bash
miaco decompose list
```

Observed failure:

```text
TypeError: Cannot read properties of undefined (reading 'substring')
```

Likely cause:

The list command assumes each loaded entry has `item.id`. This repository's
`.pde/` contains mixed historical records; at least one entry is missing the
expected shape.

Recommended issue target:

- `jgwill/mia-code`

Filed issue:

- `jgwill/mia-code#50`

Suggested behavior:

- tolerate malformed or legacy PDE entries
- show a fallback ID when possible
- warn and continue instead of aborting
