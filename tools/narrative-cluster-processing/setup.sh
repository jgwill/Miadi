#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
VENV_DIR="${NCPS_VENV:-${SCRIPT_DIR}/.venv}"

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
echo "Venv: ${VENV_DIR}"

"${PYTHON}" -m venv "${VENV_DIR}"
VENV_PYTHON="${VENV_DIR}/bin/python"

"${VENV_PYTHON}" -m pip install --upgrade pip setuptools wheel
"${VENV_PYTHON}" -m pip install -e "${REPO_ROOT}[test]"
"${VENV_PYTHON}" -m pip install numpy

if [[ "${INSTALL_TORCH}" != "0" ]]; then
  echo "Installing ${TORCH_PACKAGE} from ${TORCH_INDEX_URL}"
  "${VENV_PYTHON}" -m pip install "${TORCH_PACKAGE}" --index-url "${TORCH_INDEX_URL}"
else
  echo "Skipping PyTorch install because NCPS_INSTALL_TORCH=0"
fi

"${VENV_PYTHON}" - <<'PY'
from miadi_py.narrative_clustering import detect_gpu_capabilities

capabilities = detect_gpu_capabilities("cuda")
print("GPU runtime:", capabilities)
PY

cat <<EOF

Setup complete.
Run:
  ${SCRIPT_DIR}/smoke.sh
EOF
