#!/usr/bin/env bash
set -euo pipefail

port="${1:-18085}"
if [[ ! "$port" =~ ^[0-9]+$ ]] || (( port < 1024 || port > 65535 || port == 3335 )); then
  echo "Choose an unprivileged fixture port other than 3335" >&2
  exit 2
fi

if ! command -v busybox >/dev/null 2>&1 || ! busybox --list | grep -qx httpd; then
  echo "This fixture requires BusyBox with the httpd applet" >&2
  exit 1
fi

here="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
exec busybox httpd -f -p "127.0.0.1:${port}" -h "$here/public" -c /dev/null
