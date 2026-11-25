---
name: miadi-python-env
description: >
  Load BEFORE running any python in the Miadi ecosystem — a one-off `python3 -c`, a script,
  a TTS generation, a JSONL parse, or anything invoking tide/edge_tts/miadi tooling. Resolves
  which interpreter to use and makes the fallback visible instead of silent. Triggers on
  "python3", "run this script", "parse the jsonl", "generate audio", "edge_tts", "venv",
  "isolated python", "which interpreter", or any Bash call whose command starts with python.
---

# Miadi Python environment — resolve the interpreter, say which one you used

## The one thing

**`python3` on PATH is anaconda's, and it is not the Miadi environment.** Measured 2026-08-03:

```console
$ which -a python3
/home/jgi/anaconda3/bin/python3     ← wins on PATH, python 3.12.4, another user's conda
/usr/bin/python3                    ← system, 3.10.12

$ python3 -c 'import edge_tts'
ModuleNotFoundError: No module named 'edge_tts'

$ /usr/bin/python3 -c 'import edge_tts; print("ok")'
ok
```

Reaching for a bare `python3` means borrowing **`jgi`'s conda install** for Miadi work. It happens
to work for stdlib-only one-liners, which is exactly why it goes unnoticed until something needs a
dependency and the failure looks like a missing package rather than a wrong interpreter.

## Current reality — there is no Miadi venv yet, and that is the honest answer

```console
$ ls -d /a/src/Miadi/.venv /a/src/Miadi/venv        # neither exists
$ find /opt /var/lib/miadi /srv/miadi -maxdepth 4 -name pyvenv.cfg
/srv/miadi/_attic/runtime-hermes-navigator-leftover-260605-170502/.venv/pyvenv.cfg   # attic
```

`/a/src/Miadi/requirements.txt` exists; nothing installs it into a dedicated environment. The
chart that creates one is **`chart_1785452736962`** — *"Installing the platform creates its own
Python environment — one documented setup that leaves us independent of whatever interpreters
happen to be on a host, and that a second Python component can join without inventing its own"* —
due 2026-08-13, telescoped under `chart_1785429174820`.

**So until that chart closes, do not claim to have used the Miadi environment. There isn't one.**

## Resolution order — use the first that exists, and name it out loud

1. **`$MIADI_PYTHON`** if set. Honour it without argument.
2. **`/a/src/Miadi/.venv/bin/python`** once `chart_1785452736962` closes. Check; do not assume.
3. **The owning component's venv**, when the work belongs to a component that has one:
   - tide / ironsilk → `/usr/lib/miadi-tide/tide-runtime/bin/python`, the venv the `miadi-tide`
     deb builds behind `/usr/bin/tide` (`scripts/ops/tide-store-prune.sh` resolves it via
     `$MIADI_TIDE_PYTHON`). `~/.local/share/tide-runtime/venv` was a second install and was
     deleted on 2026-11-25 (jgwill/Miadi#1081); never install ironsilk into a venv of your own.
   - hermes-agent → `/home/mia/.hermes/hermes-agent/venv/bin/python`
   - **run a component's tooling with the component's interpreter, never with a general one**
4. **`/usr/bin/python3`** as the declared fallback — the system interpreter, which carries
   `edge_tts` and is the one the voice recipe depends on.
5. **`python3` from PATH — only for stdlib-only work, and say so.** It is another user's conda.

## The rule that makes this a skill and not a preference

**Name the interpreter in the same breath as the result.** "Parsed with `/usr/bin/python3`"
costs four words and makes a whole class of failure legible. A silent fallback is a fact that
only surfaces when it breaks something, and by then it looks like a different problem.

If you reach step 5, that is not a neutral outcome — it is a small piece of evidence for
`chart_1785452736962`, and worth an observation on it.

## Known consequences, measured

| symptom | actual cause |
|---|---|
| `ModuleNotFoundError: edge_tts` when generating voice | PATH python is anaconda's; use `/usr/bin/python3` |
| a script works interactively and fails under cron/systemd | different PATH → different python entirely |
| "the package is installed" but the import fails | installed into a *different* interpreter's site-packages |

## Related

- `chart_1785452736962` — the environment this skill exists to make unnecessary
- `chart_1785429174820` — the parent: platform services installed and inspected from repo scripting
- `scripts/ops/tide-store-prune.sh` — the existing correct pattern, already in the repo
- Memory: *Miadi voice speaking recipe* — records `/usr/bin/python3 tts-generate.py`; PATH python lacks edge_tts

🌸: An interpreter is a quiet assumption that only speaks up when it has already ruined
something. Saying its name out loud turns a hidden dependency into a sentence anyone can check.
