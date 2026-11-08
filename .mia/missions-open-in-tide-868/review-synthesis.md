# The independent review of feat/868-missions-open-in-tide, against the expectation

Reviewer: Claude Opus 5.5, the same model class as the author. Expectation committed first (4efee459).

| finding | severity | expected? | fixed in |
|---|---|---|---|
| F1 a headless call's prompt survived as a bare word and would run again on Resume | high | no (E5 named the flags, not the prompt) | 53f1a57b, ironsilk 0.9.71 |
| F2 `fresh=1` was read during render, before Next writes a `router.push` URL | high | half (E8 named the URL boundary, not its timing) | bf32d693 |
| F3 sessions of another account, or with no transcript, got a resume plan | medium | no | 53f1a57b |
| F4 a `fresh=1` read could join a collection that predates the pane | medium-low | no (E2 named its cost, not its correctness) | bf32d693 |
| F5 two Resumes in the seconds before Claude registers open one session twice; the run may differ from the plan shown | low-medium | partly (E1) | 53f1a57b (lock, opened mark, `--expect`), bf32d693 |
| F6 a reader token over the tailnet skipped `tide_submit` on a run | low | yes (E6) | bf32d693; `app/api/tide/steer` carries the same shape and is not changed here |
| F7 the pill finds missions by tmux name, which is reused | low | no | bf32d693 (worded "ran as") |

The misses cluster where the expectation already pointed (the boundary between plan and run, and between URL and cockpit), and at the data the author had not read: 132 headless starts and 45 transcripts under other accounts on the binding line.
