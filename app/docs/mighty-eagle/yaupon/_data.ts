/** 05-yaupon-device-runtime.spec.md:37-48 — the tested install path */
export const INSTALL_PATH = `termux-wake-lock                                  # hold breath during install
mkdir -p ~/src && git clone https://github.com/NousResearch/hermes-agent.git ~/src/hermes-agent
cd ~/src/hermes-agent && git checkout <herd-pin>  # ep141: 06c729706f9019a436c6db86bcc964c4522793c3
python -m venv venv && source venv/bin/activate
export ANDROID_API_LEVEL=$(getprop ro.build.version.sdk)   # critical for rust-built wheels (jiter etc.)
pip install --upgrade pip setuptools wheel
pip install -e '.[termux]' -c constraints-termux.txt
ln -sf ~/src/hermes-agent/venv/bin/hermes $PREFIX/bin/hermes
hermes version && hermes doctor
termux-wake-unlock`

export interface WorkaroundRow {
  pkg: string
  symptom: string
  resolution: string
}

/** 05-yaupon-device-runtime.spec.md:52-56 */
export const WORKAROUNDS: WorkaroundRow[] = [
  {
    pkg: "psutil",
    symptom: '"platform android is not supported" at build',
    resolution:
      'patch psutil/_common.py to treat sys.platform == "android" as LINUX, install from patched local source',
  },
  {
    pkg: "Pillow",
    symptom: "source build friction",
    resolution: "pkg install python-pillow, symlink the system package into the venv",
  },
  {
    pkg: "uvloop",
    symptom: "libuv ./configure fails on Android",
    resolution: "skip entirely — uvicorn falls back to asyncio; fine for oneshot",
  },
]

export interface ServiceRow {
  service: string
  port: string
  note: string
}

/** 05-yaupon-device-runtime.spec.md:94-98 */
export const DEVICE_SERVICES: ServiceRow[] = [
  { service: "sshd", port: "8022", note: "key auth, the herd's door" },
  { service: "pixel-recorder", port: "8768", note: "compositions source (~/compositions-nyro)" },
  {
    service: "medicine-wheel svc",
    port: "8040",
    note: "MW_API_URL=http://localhost:8040 on-device (commit f780ee41; older 3940 references are stale)",
  },
]

/** 05-yaupon-device-runtime.spec.md:31-33 */
export const PREREQUISITES =
  "git python clang rust make pkg-config libffi openssl nodejs ripgrep ffmpeg"

export const YAUPON_ISSUE_REFS: Array<[string, string]> = [
  ["jgwill/Miadi#498", "Yaupon device runtime — the tracking issue"],
  ["jgwill/Miadi#493", "ep141 — commit f780ee41 (Ilex MW port)"],
  ["jgwill/Miadi#258", "Untracked-file sync safety — the worktree discipline"],
]
