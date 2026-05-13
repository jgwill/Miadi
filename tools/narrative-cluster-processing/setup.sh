#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
VENV_DIR="${NCPS_VENV:-${SCRIPT_DIR}/.venv}"
USE_CONDA="${NCPS_USE_CONDA:-0}"
CONDA_ENV="${NCPS_CONDA_ENV:-narrative-cluster-processing}"
CONDA_PYTHON="${NCPS_CONDA_PYTHON:-3.12}"

if [[ -n "${PYTHON_BIN:-}" ]]; then
  PYTHON="${PYTHON_BIN}"
elif command -v python3.12 >/dev/null 2>&1; then
  PYTHON="python3.12"
else
  PYTHON="python3"
fi

TORCH_INDEX_URL="${NCPS_TORCH_INDEX_URL:-https://download.pytorch.org/whl/cu128}"
TORCH_PACKAGE="${NCPS_TORCH_PACKAGE:-torch}"
INSTALL_TORCH="${NCPS_INSTALL_TORCH:-1}"

echo "Narrative Cluster Processing setup"
echo "Repository: ${REPO_ROOT}"
echo "Python: ${PYTHON}"

if [[ "${USE_CONDA}" == "1" ]]; then
  if ! command -v conda >/dev/null 2>&1; then
    echo "NCPS_USE_CONDA=1 was set but conda is not available on PATH"
    exit 1
  fi
  echo "Environment mode: conda (${CONDA_ENV})"
  if ! conda env list --json | python - "${CONDA_ENV}" <<'PY'
import json
import sys

env_name = sys.argv[1]
data = json.load(sys.stdin)
names = {env.rsplit("/", 1)[-1] for env in data.get("envs", [])}
raise SystemExit(0 if env_name in names else 1)
PY
  then
    echo "Creating conda env ${CONDA_ENV} (python=${CONDA_PYTHON})"
    conda create -y -n "${CONDA_ENV}" "python=${CONDA_PYTHON}"
  fi
  RUN_PYTHON=(conda run -n "${CONDA_ENV}" python)
else
  echo "Environment mode: venv"
  echo "Venv: ${VENV_DIR}"
  "${PYTHON}" -m venv "${VENV_DIR}"
  VENV_PYTHON="${VENV_DIR}/bin/python"
  RUN_PYTHON=("${VENV_PYTHON}")
fi

"${RUN_PYTHON[@]}" -m pip install --upgrade pip setuptools wheel
"${RUN_PYTHON[@]}" -m pip install -e "${REPO_ROOT}[test]"
"${RUN_PYTHON[@]}" -m pip install numpy

if [[ "${INSTALL_TORCH}" != "0" ]]; then
  echo "Installing ${TORCH_PACKAGE} from ${TORCH_INDEX_URL}"
  "${RUN_PYTHON[@]}" -m pip install "${TORCH_PACKAGE}" --index-url "${TORCH_INDEX_URL}"
else
  echo "Skipping PyTorch install because NCPS_INSTALL_TORCH=0"
fi

"${RUN_PYTHON[@]}" - <<'PY'
from miadi_py.narrative_clustering import detect_gpu_capabilities

capabilities = detect_gpu_capabilities("cuda")
print("GPU runtime:", capabilities)
PY

cat <<EOF

Setup complete.
Run:
  ${SCRIPT_DIR}/smoke.sh
EOF
