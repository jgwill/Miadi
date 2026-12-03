# Returning Tide — Status and handoff
<!-- Ref: jgwill/Miadi#1183; jgwill/Miadi#1156; jgwill/miadi-orchestration-kit#180; Episode 586 -->

**As of:** 2026-12-03, written by Kherix (Hermes, gaia) at the end of the session that built it.
**State:** built, tested and pushed on two branches. Nothing merged, nothing released, nothing running
on gaia except a seeded duty file the installed tide ignores. Shipping is Guillaume's decision.

Read `SPEC.md` for the intent and what was measured, this file for where things are and what to do
next.

## Where everything is

| what | where |
|---|---|
| ironsilk branch | jgwill/Miadi `feat/1183-returning-tide`, worktree `/a/ws/jgwill/Miadi/1183-returning-tide` |
| kit branch | jgwill/miadi-orchestration-kit `feat/180-steering-ledger`, worktree `/a/ws/jgwill/miadi-orchestration-kit/180-steering-ledger` |
| compare | https://github.com/jgwill/Miadi/compare/main...feat/1183-returning-tide · https://github.com/jgwill/miadi-orchestration-kit/compare/main...feat/180-steering-ledger |
| issues | jgwill/Miadi#1183 (the capability), jgwill/Miadi#1156 (the draft phase, implemented here), jgwill/miadi-orchestration-kit#180 (the steering line) |
| episode | miadi-chronicle://586, circle miadi-circle://circle:1796308435299:cepahh |
| code | `runtime/tide-runtime/tide_runtime/steering.py`, `duties.py`, `agent_restore.py`, `cli.py`, `interrupted.py` (`BRIEFING_OPENING`) |
| tests | `runtime/tide-runtime/tests/test_steering.py`, `test_returning_tide.py`, `test_duties.py`; kit `claude/miadi-session-observability/tests/steering-ledger.sh` |
| restore evidence on gaia | `~/.miadi/navigator/restore/hook-261203-*.log`, `agents-261203-*.jsonl` (three boots: 08:44, 10:33, 13:32) |
| seeded duty | `~/.miadi/navigator/duties.json` (0600): `mail-watch` → `c06e9b53-88c1-4d0b-bf72-90c3ff273c2c` |
| the Codex plan Phase 2 came from | `~/.codex/sessions/2026/11/30/rollout-2026-11-30T13-44-37-01a22dc5-f456-72d2-8ce5-c5524de3d0a2.jsonl`, the assistant message holding `<proposed_plan>` |

## Built and verified

- Steering ledger: the kit writes one line per prompt to `<sessiondata>/data/steering.jsonl` (plugin
  0.1.61); tide reads it with Claude Code's history and sets aside its own briefings.
- First wave: up to 6 sessions steered in the 24 h before the cut, the last steered first, before
  drafts and every other agent.
- Drafts (#1156): each pane gets its newest draft; older ones are skipped without waiting and
  dismissed once the newest is typed.
- A relaunch tmux did not take in time gets a 30 s send and one second try.
- Standing duties: `tide agents duty …`; a duty comes back before the first wave with its
  instruction as its first prompt, never answering a plan or question that waits for the person.
- Reasons on every restore log line: `steered_at`, `steer_source`, `wave`, `duty`.

Evidence: ironsilk suite 637 passed, 37 skipped; kit test 15 checks. A kit line written from a live
tmux pane is read by tide, and cancelled by a tide briefing line. A dry run on the live 13:32 snapshot,
steers and drafts relaunches the six sessions steered last within 1.1 min of the hook (on the day the
one steered last came back at +38 min), skips 50 of 74 drafts without waiting, and ends all 48
relaunches by +8.3 min. With the duty, `mail-watch` relaunches first.

## Decisions that are Guillaume's, with recommendations

| # | decision | recommendation | why |
|---|---|---|---|
| D1 | Ship Phase 1 and the duties to gaia | **Yes, now.** Release order below. | Three boots on 2026-12-03 cost 30, 35 and 43 minutes before the session in use returned; every change is behind tests and a live dry run, and each new behavior can be turned down (`--first-wave 0`, `tide agents duty pause`). |
| D2 | Who answers for `mail-watch` (`--accountable`) | **Miadi Factory, `node:agent:1793203576790:qed8et`**, with Guillaume deciding for it | The watch sends and threads mail on `sanctuaireagentique.com`, the Factory's own mailbox (miadi@sanctuaireagentique.com); root `AGENTS.md` asks that factory-level actions not always be Guillaume's. Command: `tide agents duty` has no `--accountable` edit yet, so `remove` and `add` again, or edit `duties.json`. |
| D3 | Which other sessions become duties | **None yet.** Read the first restore after the release, and make a duty of any session you had to wake by hand. | The other six sessions with listeners at the 13:31 cut were episode companions (`episode-{44,120,257,550,564,580}-mia-companion`). They are already briefed and started right after the first wave. Six duties would put six relaunches (one minute) ahead of the sessions you work in. |
| D4 | First wave size and window | **Keep 6 and 24 h.** | On 2026-12-03, 6 sessions were steered within 24 h of the cut and 4 within 6 h; 6 relaunches take one minute at the 10 s pace. Set per host with `MIADI_TIDE_FIRST_WAVE` / `MIADI_TIDE_STEERED_WITHIN_HOURS` if it proves wrong. |
| D5 | What counts as a person's steer | **Keep: every prompt except a briefing, a task notification and a cross-session message.** | No case on 2026-12-03 where a seat's prompt or a scheduled one put the wrong session first. Add an `origin` field (Phase 2 item 4) when one does. |
| D6 | Phase 2 item 2, no automatic briefing past 60 min of quiet | **Not now. Measure first.** | The 7 sessions briefed at 13:37 all had listeners that ended with the machine; without a briefing they would sit with dead listeners. Count the briefings, and the model turns they cost, at the next restore. |
| D7 | Phase 2 item 3, park cold sessions at boot | **Build only the read-only list next (`tide agents recovery list`); keep relaunching at boot.** | With the first wave back in a minute, the cold relaunches no longer delay you. Parking would save memory but risks sessions not coming back, the failure that started this. |
| D8 | Codex sessions in the restore | **Yes, as its own issue.** | tide resumes no Codex session (`launchers.RESUME_RULES` holds hermes and pi). The Tide-Design Codex session was brought back by hand at 14:08. Check `codex resume` usage on gaia before writing the rule. |
| D9 | `t1-tide-reboot-slow-prep-followup-episode-2612030904` | **Resume it.** It is still at a bare shell. | Its relaunch failed at 14:14 (`tmux send-keys` timed out after 5 s, fixed on the branch), and a failed relaunch leaves no `@miadi-resume` note, so `tide agents resume` does not know it. The exact command is the `command` of its step in `~/.miadi/navigator/restore/agents-261203-133744.jsonl` (`claudeissue … --resume 3c023080-58c7-45ff-a751-5a499cdbb0f0`), typed in its own pane. |

## Next steps, in order, for the session that picks this up

1. **Wait for D1.** Do not merge or release without Guillaume's word.
2. **On D1 = ship:**
   1. Kit: merge `feat/180-steering-ledger` (plugin 0.1.61). Gaia's Claude Code runs the plugin from
      `~/.claude/plugins/cache/miadi-orchestration-kit/miadi-session-observability/<version>`. Done
      when 0.1.61 is there; a session writes the steering line from its next start. tide works without
      it (Claude Code's history alone), so this step is not a blocker.
   2. ironsilk: merge `feat/1183-returning-tide`, then `runtime/tide-runtime/RELEASE.md` § "Publishing
      from gaia": `python bump.py patch` (0.9.95 → 0.9.96), build, upload as jgi, check the hashes.
   3. `miadi-tide`: in the kit, `Version:` in `packages/miadi/deb/miadi-tide/DEBIAN/control` (0.1.48 →
      0.1.49), the Termux pin `packages/miadi/deb/termux/miadi-tide/prefix/share/miadi-tide/requirements.txt`
      (`ironsilk==0.9.96`), build, `test-install.sh`. Then the `miadi-factory-delivery` skill: apt
      upgrade on gaia, restart `tide-runtime.service`, `tide doctor --require-daemon`.
   4. On gaia, read-only: `tide agents restore --dry-run --force` and `tide agents duty list`.
   5. Close jgwill/Miadi#1156 and kit#180 with the release; comment on #1183.
3. **After the next reboot:** read `hook-*.log` and `agents-*.jsonl`. Done when the first relaunch is
   `mail-watch` within seconds of the hook, the first wave is back within two minutes, the draft phase
   takes seconds, and no step reads `failed:`. Write the times into #1183 and Episode 586.
4. Then, as Guillaume chooses: D2 and D3, then D7 (read-only recovery list), then D8 (Codex).

## How to read and test without changing anything

```bash
cd /a/ws/jgwill/Miadi/1183-returning-tide/runtime/tide-runtime
P=/usr/lib/miadi-tide/tide-runtime/bin/python3.12          # the miadi-tide deb's venv; no Miadi venv exists
uv run --no-project --python $P --with pytest --with pytest-asyncio -- env PYTHONPATH=. python -m pytest tests -q -p no:cacheprovider
# the branch's CLI against live data, read-only:
MIADI_SESSION_DIR=/src/_sessiondata PYTHONPATH=. $P -c "import sys; sys.argv=['tide','agents','restore','--dry-run','--force']; from tide_runtime.cli import main; main()"
MIADI_SESSION_DIR=/src/_sessiondata PYTHONPATH=. $P -c "import sys; sys.argv=['tide','agents','duty','list']; from tide_runtime.cli import main; main()"
```

A dry run on a live server sees agents already running and skips them; to see the boot order, replay
with each pane's command forced to `bash` (`tide-runtime-operator` skill, "Restore forensics").

## What a session learned here, so the next one need not

- `~/.claude/history.jsonl` holds the restore's own briefings as if typed. Read it through
  `steering.by_machine`, never raw, or the briefed sessions rank first.
- The kin file cited #1156 and the code went against it until the issue was read. Load
  `skills/open-issues-before-change` before changing a function.
- Measure a slow restore from `agents-*.jsonl` before reasoning about order: the 26 minutes were 30 s
  waits on drafts, not the order.
- Never run `tide agents restore` without `--dry-run` on the live server. Never print a draft's
  `text`: ids, lengths and digests only.
- A session reference (`miadi-tmux://…`) is read with `miadi-hooks-interpret digest <full id>`, the id
  from `tide agents list` or the binding line. `search --session <id>` takes seconds; unfiltered it
  takes about a minute. A Codex session without hooks has only its rollout.
