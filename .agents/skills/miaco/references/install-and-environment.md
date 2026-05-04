# miaco Install And Environment

## Install

```bash
npm install -g mia-co
miaco --help
```

From the `mia-code` repository:

```bash
cd miaco
npm install
npm run build
npm link
```

## Packaged Skill

```bash
miaco skill show
miaco skill install
miaco skill install --global --yes
```

`--yes` creates a `.claude/skills/miaco` symlink. `--force` replaces an existing install or symlink.

## Key Environment Variables

| Variable | Purpose |
|---|---|
| `MIACO_DEFAULT_ENGINE` | Default engine: `copilot`, `claude`, `gemini`, `codex`, or `pva` |
| `MIACO_MODEL` | Cross-engine model override |
| `MIACO_PVA_PROVIDER` | PVA provider override |
| `MIACO_PVA_MODEL` | PVA model override |
| `MIACO_PVA_THINKING` | PVA thinking level |
| `MIACO_QMD_CONTAINER_DISABLED` | Use host-local `qmd` when set to `1` or `true` |
| `MIACO_QMD_BIN` | Explicit host-local `qmd` binary |
