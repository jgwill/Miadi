# Narrative Cluster Processing System

Traceability: `jgwill/Miadi#314`

This folder provides a repo-local, isolated Python environment for testing the
narrative clustering simulation with optional CUDA acceleration. It avoids
global Python, conda, and system CUDA changes.

Before expanding clustering behavior, use this tool with the parity inventory in
`rispecs/narrative-clustering-314/inventory.md` and
`rispecs/narrative-clustering-314/implementation-plan.md` so Python checks align
with TypeScript runtime expectations.

## Quick Start

From the repository root:

```bash
tools/narrative-cluster-processing/setup.sh
tools/narrative-cluster-processing/smoke.sh
```

The setup script creates `tools/narrative-cluster-processing/.venv`, installs
Miadi in editable test mode, installs NumPy, then installs PyTorch from the
selected wheel index. On Linux GPU hosts the default index is the PyTorch CUDA
12.8 wheel index.

## Useful Overrides

```bash
PYTHON_BIN=/usr/bin/python3.12 tools/narrative-cluster-processing/setup.sh
NCPS_INSTALL_TORCH=0 tools/narrative-cluster-processing/setup.sh
NCPS_TORCH_INDEX_URL=https://download.pytorch.org/whl/cpu tools/narrative-cluster-processing/setup.sh
NCPS_PREFERRED_DEVICE=cpu tools/narrative-cluster-processing/smoke.sh
NCPS_SAMPLE_LIMIT=9 tools/narrative-cluster-processing/smoke.sh
NCPS_USE_CONDA=1 NCPS_CONDA_ENV=miadi-narrative tools/narrative-cluster-processing/setup.sh
```

Environment variables:

- `NCPS_VENV`: venv path. Defaults to this folder's `.venv`.
- `PYTHON_BIN`: Python used to create the venv. Defaults to `python3.12` when
  available, otherwise `python3`.
- `NCPS_INSTALL_TORCH`: set to `0` to skip PyTorch installation.
- `NCPS_TORCH_INDEX_URL`: PyTorch wheel index. Defaults to CUDA 12.8.
- `NCPS_TORCH_PACKAGE`: PyTorch package spec. Defaults to `torch`.
- `NCPS_PREFERRED_DEVICE`: smoke-test device preference, usually `cuda` or
  `cpu`. Defaults to `cuda`.
- `NCPS_SAMPLE_LIMIT`: replay fixture limit for the smoke test. Defaults to `5`.
- `NCPS_USE_CONDA`: set to `1` to install/run in a conda environment instead of a venv.
- `NCPS_CONDA_ENV`: conda environment name when `NCPS_USE_CONDA=1`. Defaults to `narrative-cluster-processing`.
- `NCPS_CONDA_PYTHON`: Python version used when creating the conda env. Defaults to `3.12`.

## MCP role and orchestration draft note

For runtime rollout, pair this tool with MCP role planning in `mcp_server/`
(tool roles and launch scripts) so bucket-review responsibilities can be
assigned explicitly to agent/human roles.

## Edge-case sequence coverage note

Current smoke checks replay single-event fixtures. A next execution wave should
add sequence fixtures that combine webhook events with local session lifecycle
events so review tooling can test decomposition-driven edge cases.

## What The Smoke Test Covers

`smoke.sh` runs:

1. a GPU capability probe through `miadi_py.narrative_clustering`;
2. the focused narrative clustering pytest files;
3. the webhook replay helper with `--use-gpu`.

The current #314 implementation uses GPU as a lightweight semantic simulation
path through small PyTorch tensor operations. It does not yet install or run a
production embedding model.
