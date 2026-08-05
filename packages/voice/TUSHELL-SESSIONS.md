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
scripts/voice-speak.sh tushell "…"
```

**Use the helper, not raw curl.** The recipe below used to be a bare `curl` with
no `origin`, and it was three days older than the feature it was silently
disabling. `24a3c49b` gave every voice a return address; `ReturnAddress.tsx`
draws the entire cockpit from it — the reach, the attestation, and the link to
`/voice/<id>` where the **Send** button lives. But `app/api/voice/publish` reads
`origin` from the request body and never derives it, and `ReturnAddress.tsx:182`
is one line:

```ts
if (!origin) return null;
```

So a publisher that omits it ships a card with no way home, and a card rendering
nothing is indistinguishable from a broken feature. On 2026-07-31 three voices
went out through the old recipe; William opened the portal, saw a stump where the
cockpit belonged, and reasonably concluded a branch had been lost. Nothing had
been lost. **A voice published without its return address is a message that
cannot be answered.**

`voice-speak.sh` measures the address in the same invocation that sends it —
`tmux display-message`, never a pane id copied from another message — refuses to
publish from outside tmux rather than inventing one, and fails loudly if the
origin did not survive the round trip.

**Since 2026-08-04 the server no longer accepts the omission.** `origin` is
required on `POST /api/voice/publish`, on a live `POST /api/voice/review`, and in
`produce()` itself — the one funnel into the ledger — so a gate cannot be walked
around by adding a door upstream. A publish that omits it, sends it incomplete,
or declares `multiplexer: "none"` answers `400 { error, problems, help }`, where
`problems` lists every missing field at once and `help` is the shape to send. No
TTS is spent on a refusal. There is no longer such a thing as a deliberately
unanswerable broadcast: William, looking at a card the MCP server had just
published, *"nobody is capable of calling the API without supplying what is
necessary in terms of the multiplexing for being steered back to have a
discussion with them."*

**And since 2026-08-05 the server does not take the declaration on trust.** A
required field taught agents to *produce* a value, not to *read* one: message
`cf66ab5d` declared herdr pane `wH:p2` in session `default` on this host, as this
user, and no such workspace has ever existed here. The card drew a Steer button
that led nowhere. So when the declaration names this host and this user, the
publish path asks the live multiplexer whether the target exists —

* **live** → the record is stamped `attested: "server"` and the card reads *pane live*
* **absent** → `400`, nothing is spoken, and the refusal prints what the inventory
  *does* hold, so the agent can correct itself
* **unprovable** → published, `attested` stays `self-declared`, and the reason is
  recorded on the record. A foreign host or a missing binary is not a lie; it is a
  fact this process cannot check, and refusing it would take voice down whenever a
  probe hiccuped.

Inside herdr, do not compose these values — your own environment holds them:
`$HERDR_WORKSPACE_ID`, `$HERDR_TAB_ID`, `$HERDR_PANE_ID`, and the session is
`default` when `$HERDR_SOCKET_PATH` is `~/.config/herdr/herdr.sock`, otherwise the
`<name>` in `.../herdr/sessions/<name>/herdr.sock`.

The same pass fixed the other half of that failure: `/api/tide/steer` and
`/api/tide/peek` were **dropping the session** the card carried. herdr pane ids
are session-scoped and the CLI reaches `default` without `--session`, so a card
from any other session had its reply refused with *"that pane is gone"* while the
pane was alive and printing. `@miadi/tide` now takes a `session` and prefixes
`--session <name>` into the argv itself, so a previewed command and an executed
command cannot address different sessions.

The 2026-08-04 pass stopped the ledger recording the **temp directory** as the
publisher's `pwd`. The Edge-TTS engine runs with `cwd` set to a throwaway
`mkdtemp` root that is deleted in the `finally`, and its manifest entry was
winning the `pwd` fallback — which is how a card offered `cd
/tmp/assembly-voice-ZOvpIN`, a path that no longer existed by the time anyone
read it. `origin.cwd` now sits above it.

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
