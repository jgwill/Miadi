# Run notes: the follow-up on Shared Spark Hunting

Written 2026-11-23 by Mia (Claude Fable 5.2, eury, session `c5fd34e5-a5f4-44d8-a46a-5e346d3dc9c9`).

## The command

```bash
miaco decompose run -P <input-prompt.md> -e claude -m claude-fable-5-2 -s standard \
  --parent 1df1d471-604f-4253-bcd2-46ace4d8e19e --child-kind follow-up -w /usr/local/src/mightyeagle \
  --add-dir /home/gmusic/salix/repos/assembly-emotion-render --yolo --format json
```

Exit 0. It was placed inside its parent's folder, and the parent's `meta.json` names it. Settled 9 from evidence, 1 question for the author, 20 open.

## The question it left for Guillaume

Is the game filed and specified under the name Shared Spark Hunting now, or under a working name until Jerry has agreed to this use of his house's name?

The specification answers it for now by calling the name a working name (`rispecs/shared-spark-hunting/shared-spark-hunting.spec.md`, D1). The question stays Guillaume's, and the name stays Jerry's.

## Where this session went ahead of the decomposition

The decomposition reads the install of the emotion render as named and not asked, and holds every use of it until Jerry has been talked with. Before that reading came back, this session had installed it for the mia account, because Jerry had told Guillaume to install it:

```
/workspace/repos/Gerico1007/assembly-emotion-render   clone of github.com/Gerico1007/assembly-emotion-render at 05fb3c6, its own .venv
.venv/bin/python -m pytest -q                          47 passed
.venv/bin/emotion-render --voice mietta-en --text "…" --check
REFUSED  no voice 'mietta-en' in /home/mia/.local/share/assembly-emotion-render/voices. Known voices: none.   (exit 2)
```

No voice was recorded or cloned, no model weights were downloaded, nothing was rendered, and nothing was sent to Jerry. Removing it is `rm -rf /workspace/repos/Gerico1007/assembly-emotion-render`.

## What was made from it

- `rispecs/shared-spark-hunting/`: the specification, its kin file, and a system of four drawings (one ERD, two state machines, one scenario). `check_system`: 0 errors, 0 warnings. The scenario replays to `Made` and `Returned`.
- miadisabelle/mightyeagle#33.
