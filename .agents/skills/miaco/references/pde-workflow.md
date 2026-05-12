# miaco PDE Workflow

Use this sequence when a request is large enough that acting directly would lose implicit intent.

## 1. Read the prompt as a PDE

```bash
miaco decompose run -p "<prompt>" --json
```

The JSON output includes the PDE UUID and directory. Keep that UUID for later steps.

## 2. Add child context when work splits

```bash
miaco decompose run --parent <parent-uuid> --child-kind issue -p "<child prompt>" --json
```

Use `milestone` for a root scope, `issue` under a milestone, `sub-task` under an issue, `follow-up` for discovered work, and `refinement` when rereading the same artifact with new information.

## 3. Enrich with local knowledge

```bash
miaco qmd-inquiry-decompose <pde-id>
```

Use enrichment before planning when the repository, wiki, or notes probably contain important context.

## 4. Convert to Structural Thinking and STC

```bash
miaco pde-to-st <pde-id>
miaco stc <pde-id>
```

The useful handoff is the structural gap between desired outcome and current reality, not just a task list.

## 5. Continue or steer

```bash
miaco continue --pde <pde-id>
miaco steer --pde <pde-id> -p "<next instruction>"
```

Use `steer` for a bounded non-interactive nudge. Use `continue` when the provider session should resume interactively.
