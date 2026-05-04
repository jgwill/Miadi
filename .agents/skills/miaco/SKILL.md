---
name: miaco
description: Use miaco to decompose prompts into PDE trees, enrich them with QMD, translate inquiry into Structural Thinking, generate Structural Tension Charts, and continue or steer agent sessions.
license: MIT
compatibility: Requires the miaco CLI from the mia-co package.
metadata:
  author: Guillaume D. Isabelle
  version: "1.0.0"
allowed-tools: Bash(miaco:*)
---

# miaco - Engineering World CLI

`miaco` is the Engineering World command surface inside the `mia-code` family. Use it when the work needs a structured reading before action: prompt decomposition, inquiry enrichment, Structural Thinking, Structural Tension Charts, and session continuation.

## Status

!`miaco status 2>/dev/null || echo "Not installed: npm install -g mia-co"`

## Core Flow

1. Decompose the request before implementation:

```bash
miaco decompose run -p "Add a health endpoint that reports DB and Redis status" --json
```

2. Enrich the decomposition with local knowledge when QMD is available:

```bash
miaco qmd-inquiry-decompose <pde-id>
```

3. Translate the PDE into Structural Thinking questions:

```bash
miaco pde-to-st <pde-id>
```

4. Generate or inspect the Structural Tension Chart:

```bash
miaco stc <pde-id>
miaco chart list
```

5. Continue or steer the active session when execution should happen in the same context:

```bash
miaco continue --pde <pde-id>
miaco steer --pde <pde-id> -p "Implement the next verified step"
```

## Command Map

| Command | Use |
|---|---|
| `miaco decompose run` | Persist a PDE tree from a prompt |
| `miaco decompose list` | List recent PDEs |
| `miaco decompose get <id>` | Retrieve a PDE by ID |
| `miaco qmd` | Query the configured QMD knowledge base |
| `miaco qmd-inquiry-decompose` | Add QMD findings to a PDE inquiry |
| `miaco pde-to-st` | Convert PDE intent into Structural Thinking questions |
| `miaco stc` | Convert PDE intent into a Structural Tension Chart |
| `miaco clarify` | Resolve ambiguity inside an existing PDE tree |
| `miaco continue` | Continue a PDE tree through an interactive provider session |
| `miaco steer` | Send a non-interactive prompt into an existing PDE session |
| `miaco schema`, `validate`, `trace`, `chart` | Engineering support commands |

## Engine Selection

Set `MIACO_DEFAULT_ENGINE` to choose the default decomposition engine. Supported engines include `copilot`, `claude`, `gemini`, `codex`, and `pva`.

```bash
MIACO_DEFAULT_ENGINE=pva miaco decompose run -p "Design the workspace setup"
MIACO_DEFAULT_ENGINE=codex miaco steer --pde <pde-id> -p "Review the implementation"
```

Provider binaries can be overridden with `MIA_CODE_COPILOT_BIN`, `MIA_CODE_CLAUDE_BIN`, `MIA_CODE_GEMINI_BIN`, `MIA_CODE_CODEX_BIN`, and `MIA_CODE_PVA_BIN`.

## QMD Mode

`miaco qmd` uses the configured QMD wrapper. To call a host-local `qmd` binary instead of a container, set:

```bash
MIACO_QMD_CONTAINER_DISABLED=1 miaco qmd query "workspace submodule guidance"
MIACO_QMD_BIN=/path/to/qmd miaco qmd search "PDE lineage"
```

## References

- `references/pde-workflow.md` for the PDE to STC path.
- `references/install-and-environment.md` for install and environment notes.
