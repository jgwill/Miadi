#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
VENV_DIR="${NCPS_VENV:-${SCRIPT_DIR}/.venv}"
VENV_PYTHON="${VENV_DIR}/bin/python"
PREFERRED_DEVICE="${NCPS_PREFERRED_DEVICE:-cuda}"
SAMPLE_LIMIT="${NCPS_SAMPLE_LIMIT:-5}"

if [[ ! -x "${VENV_PYTHON}" ]]; then
  echo "Missing venv Python: ${VENV_PYTHON}" >&2
  echo "Run tools/narrative-cluster-processing/setup.sh first." >&2
  exit 2
fi

cd "${REPO_ROOT}"

echo "Narrative Cluster Processing smoke"
echo "Repository: ${REPO_ROOT}"
echo "Venv: ${VENV_DIR}"
echo "Preferred device: ${PREFERRED_DEVICE}"

if command -v nvidia-smi >/dev/null 2>&1; then
  nvidia-smi --query-gpu=name,driver_version,memory.total,memory.used --format=csv,noheader
else
  echo "nvidia-smi not found; continuing with Python capability probe."
fi

NCPS_PREFERRED_DEVICE="${PREFERRED_DEVICE}" "${VENV_PYTHON}" - <<'PY'
import os

from miadi_py.narrative_clustering import detect_gpu_capabilities

preferred = os.environ.get("NCPS_PREFERRED_DEVICE", "cuda")
capabilities = detect_gpu_capabilities(preferred)
print("GPU runtime:", capabilities)

try:
    import torch

    print("torch:", torch.__version__)
    print("torch cuda:", torch.cuda.is_available())
    if torch.cuda.is_available():
        print("torch device:", torch.cuda.get_device_name(0))
except Exception as error:
    print("torch import failed:", error)
PY

"${VENV_PYTHON}" -m pytest \
  tests/test_narrative_clustering.py \
  tests/test_narrative_clustering_replay.py \
  -q

"${VENV_PYTHON}" scripts/narrative_clustering_replay.py \
  --profile github-webhook \
  --limit "${SAMPLE_LIMIT}" \
  --use-gpu \
  --preferred-device "${PREFERRED_DEVICE}"
