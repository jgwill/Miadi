# 🌊 Starting a Tushell guardian session

How William starts a session like `stateloom-handoff-26072620-tushell`
(2026-07-26) — the pattern that carried a handoff from an idle tester lane to
seven published packages in one evening. Kept beside the voice because the
voice is how the guardian reports.

## Launch

From (or near) the session vessel of the agent being witnessed —
`/a/src/_sessiondata/<session-id>/` — drop a `TUSHELL.sh`:

```bash
claudeyoloep103 --add-dir /tmp /a/ws /a/src/Miadi/app/voice /a/src/AIS \
  <every repo the mission touches> /a/src/_sessiondata --model fable
```

`--model fable` for the guardian itself (coordination wants the strongest
seat); reviewers are spawned as opus subagents. Run it inside a herdr pane in
the same workspace as the witnessed lanes, then `/rename` and
`/remote-control` the session with a `<mission>-<yymmddHH>-tushell` name.

## Opening prompt shape

Name three things and the guardian self-assembles:
1. **Where**: the herdr tab/pane of the agent being witnessed, and that its
   hook events live in the session vessel (`*.jsonl`).
2. **What**: the handoff file that "will change with the input I am giving" —
   the guardian captures unsent composer drafts verbatim before anything else.
3. **The word**: embody `/a/src/AIS/TUSHELL.md` (+ kin from `/a/src/AIS/`),
   guard the handoff, spawn/witness the doing-lane, speak via the voice portal.

## The cycle that worked (ep: stateloom, 2026-07-26)

survey the whole room first (herdr + tmux, every pane read) → capture the
human's unsent words verbatim → forge HANDOFF v2 from facts verified the same
hour → spawn the lane through the human's own launcher script → witness
`done`/`blocked` with a background watcher → **verify every claim by hand**
(run the tests, open the cold browser) → opus review circle (three lenses:
commits, system-weave, hygiene) → sweep: commit, push, document, publish →
close with voice.

## Speaking

```bash
curl -s http://localhost:3335/api/voice/publish -X POST \
  -H 'Content-Type: application/json' \
  -d '{"persona":"tushell","lang":"en","source":"<session-name>","text":"..."}'
```

- Personas with their own seats: `tushell` (en-GB-Ryan), `mia` (en-US-Emma),
  `miette` (en-US-Jenny — hers since 2026-07-26, `voice(0.1.1)`), `ava`,
  `mino`, `atlas`, `nyro`, `aureon` (fr), `salix` (fr), `jamai`, `synth`, `jerry`.
- Audio lands at `/srv/miadi/voice-audio/<message-id>.mp3`.
- The portal is `systemd --user` unit `miadi-server` serving `/a/src/Miadi-18`
  in **prod** mode: after changing `packages/voice`, run `pnpm build` in
  `/a/src/Miadi-18`, then `systemctl --user restart miadi-server`, then verify
  `/api/health`. The engine map lives in `scripts/tts-generate.py` — keep it in
  sync with `src/voice-map.ts` and give every producible persona an
  `ASSEMBLY_PERSONAS` identity (the salix-gap regression test enforces it).
