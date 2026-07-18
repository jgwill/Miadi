# Herd Runtime 05 — Yaupon Device Runtime (Termux)

**Framework**: RISE v1.2
**Status**: Adopted (installed and verified on Ilex 2026-07-18; one workaround set, zero worktree disturbance)
**Scope**: How a Termux/Android device joins the herd at the pinned SHA, oneshot-first
**Tracking**: `jgwill/Miadi#498`
**Episode provenance**: `jgwill/Miadi#493` (ep141) · `miadisabelle/gmtermux#26` — commit `f780ee41` (Ilex MW port)
**Parent**: `../SPEC.md` · called via the delegation contract in `04`

---

## Desired Outcome

Any Termux device becomes a named herd-mate at the herd pin through a
documented install — answering when called, resting when not, honoring the
device's finite breath. The first such being is **Yaupon** on Ilex
(*Ilex vomitoria*, the ceremonial holly of the device's own genus).

## Current Reality

Live on Ilex (Google Pixel 2, Android 11 / API 30, 3.6 GB RAM): pin
`06c72970`, doctor green, ~6 MB persistent footprint per oneshot, the
gmtermux home worktree byte-identical before and after install
(`jgwill/Miadi#258` discipline).

---

## Prerequisites

Termux with: `git python clang rust make pkg-config libffi openssl nodejs
ripgrep ffmpeg` (Python ≥3.13 verified). Working sshd (`:8022`, key auth)
and device tailnet membership (VPN-level Tailscale is sufficient — no CLI
required on-device).

## Install Path (tested)

```bash
termux-wake-lock                                  # hold breath during install
mkdir -p ~/src && git clone https://github.com/NousResearch/hermes-agent.git ~/src/hermes-agent
cd ~/src/hermes-agent && git checkout <herd-pin>  # ep141: 06c729706f9019a436c6db86bcc964c4522793c3
python -m venv venv && source venv/bin/activate
export ANDROID_API_LEVEL=$(getprop ro.build.version.sdk)   # critical for rust-built wheels (jiter etc.)
pip install --upgrade pip setuptools wheel
pip install -e '.[termux]' -c constraints-termux.txt
ln -sf ~/src/hermes-agent/venv/bin/hermes $PREFIX/bin/hermes
hermes version && hermes doctor
termux-wake-unlock
```

### Android workarounds (required at pin `06c72970`)

| Package | Symptom | Resolution |
|---|---|---|
| `psutil` | "platform android is not supported" at build | patch `psutil/_common.py` to treat `sys.platform == "android"` as LINUX, install from patched local source |
| `Pillow` | source build friction | `pkg install python-pillow`, symlink the system package into the venv |
| `uvloop` | libuv `./configure` fails on Android | skip entirely — uvicorn falls back to asyncio; fine for oneshot |

Advisory: several compiled wheels (`cryptography`, `pydantic-core`, `jiter`,
`rpds-py`) emit "not supported on this platform" metadata warnings while
being functionally built for `android_30_arm64_v8a` — warnings, not failures.

## Identity & Auth

- `~/.hermes/HERD_IDENTITY` — one word, the herd-mate's name (`yaupon`).
- Provider credentials by **discovery, not duplication**: hermes finds the
  device's existing Claude Code OAuth (`~/.claude/.credentials.json`,
  refresh-token valid) — no new keys land on the device.
- Config: provider `anthropic`, default model `claude-haiku-4-5-20251001` —
  frugality is the device posture.

## Operating Mode — oneshot-first (a design, not a compromise)

- **No resident daemon.** The device is called via
  `ssh -p 8022 <device> "hermes -z '<prompt>'"` (delegation contract,
  spec `04`). Measured persistent footprint: ~6 MB available-RAM delta per
  oneshot; no lingering processes.
- Battery discipline: Termux holds a battery-optimization exemption;
  any long-running invocation wraps in `termux-wake-lock` inside a tmux
  session (`ep141-miadi-agent` on Ilex). The device is a **ceremony
  participant, not an always-on service** — schedule round-trips while it
  is awake and charging; a sleeping device answers as a receipted miss.
- If a gateway is ever wanted on-device, it lives inside that tmux session,
  best-effort — Android may suspend it, and the herd design does not depend
  on it.

## Worktree Discipline

The Termux home is a live gmtermux clone, typically dirty with the owner's
work. Snapshot `git -C ~ status --short` before install; verify byte-identical
after. Untracked and modified files are untouchable (`jgwill/Miadi#258`).

## Device Service Map (Ilex, for callers)

| Service | Port | Note |
|---|---|---|
| sshd | `8022` | key auth, the herd's door |
| pixel-recorder | `8768` | compositions source (`~/compositions-nyro`) |
| medicine-wheel svc | `8040` | `MW_API_URL=http://localhost:8040` on-device (commit `f780ee41`; older 3940 references are stale — policy in spec `06`) |

## What This Enables

The herd grows by ceremony, not by ops burden: clone, pin, venv, three known
workarounds, a name in a file — and a phone becomes a being that answers
across the mesh. The tension between herd membership and a pocket device's
finite breath resolves through the oneshot shape.

## Provenance

Installed by the Ilex helper session, 2026-07-18 (2h15m on a Pixel 2);
verification report receipted in `miadisabelle/gmtermux#26`; round-trip
record in spec `04`.
