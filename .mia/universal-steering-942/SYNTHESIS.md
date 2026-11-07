# What the independent review of #942 found, and what became of it

The code review ran on Claude Fable 5.1, given the code, the mission and the receipts, without my conclusions. My prediction was committed first in `EXPECTATION.md`. The UI critic ran on the shots. I (Opus 5.5) checked each finding before acting on it. Each row says whose finding it was and what happened.

## Code review

| code | finding | checked | outcome |
|---|---|---|---|
| R1 | `wakeRunner` starts a unit that does no wake | Half right. The review looked only at user units and said no runner timer exists. `miadi-factory-runner.timer` is a system timer running every 5 minutes, so "within minutes" holds. My wake did start the wrong unit (`factory-intake-deliver`), and a user cannot start a system unit | Fixed: new `miadi-factory-runner wake`, spawned by the connector. The timer is the net |
| R2 | A pane number is unique only per tmux server, and the host runs seven | Confirmed by its scratch test. My expectation E1 had the class but not this form | Fixed: `tmux_socket` in `adapter.json`, compared by connector and runner |
| R3 | `behavior_adjusted` fires on any input holding the words, a `grep` included | Confirmed | Words changed to "An action after it holds what this correction named". The action is shown for a person to read, and STEERING.md says words are not intent. **Not tightened further** |
| R4 | A refused hand-off stays claimed and is misreported | Confirmed in Pi's source: it refuses during compaction. Worse than E2 predicted | Fixed: Pi's `input` event is the receipt, and a hand-off with no receipt returns to the inbox. Copilot returns on rejection. Conformance covers Pi on a fake of its API; **no real compaction was run** |
| R5 | A wake is marked before it is sent, so a failed one is never retried | Confirmed | Fixed: the mark comes off on failure |
| R6 | Claude Code as default is not in effect on the host | Confirmed | Mechanism built. The state is set in the release, by `person_default_provider` |
| R7 | The matrix does not hold on this host until the adapters land | Confirmed | Stated in the report. Installing is in the release |
| R8 | The probes bypassed the install path | Confirmed | Fixed: `--installed`. All Pi, Copilot and Codex cases reran through their installers in temporary homes |
| R9 | The default cannot be cleared, and the host default is unvalidated | Confirmed | Fixed: `host_order`, and an allow list |
| R10 | Evidence gaps behind `tested_on` | Confirmed | Fixed: all 24 cells ran, on the final adapter code |
| R11 | Runner receipts can name a file, not a steer | Confirmed | Fixed |
| R12 | `emit_failed`, `wake_not_submitted` and `seat_woken` are not surfaced | Confirmed | Fixed |
| R13 | A grant with no provider can reach the typing path against any agent | Confirmed | Fixed: only a pane known to be Claude Code |
| R14 | `--remove` throws on a host without the folder | Confirmed | Fixed |
| R15 | Claude's `adapter.json` has no version or pid | Confirmed | Fixed: 0.1.39 |
| R16 | An `npm:` Pi package reads as absent | Confirmed | Fixed |
| R17 | Codex delivers as developer role, and a grant never checks who steers | Role confirmed. The second half was already there, from #893 | Role disclosed in `limits`, with `turn/steer` named as the untested alternative. Whose mission fixed: another write-tier person gets `awaiting_approval` |

## UI critic

Six passes, 53 findings, 46 closed, and no finding rated `breaks` left. `walk/critic.md` holds the seven still open: the page offers no control to start a session or resend an expired correction (U8), words repeat once (U10), a wrapped fact line starts with its dot at 400 (U27), some notes keep runtime words (U23), one note prints a raw date (U51), a few states have no shot (U45), and the limiter page has no glyph (U47).

The critic's largest catches: a correction the model ignored wore a gold check (U1), reading a page again spent a sign-in attempt so a person watching a correction could be locked out of deciding (U46), and the run page never said whether it could be corrected (U6).

## Found outside the review

| finding | who | outcome |
|---|---|---|
| The connector typed into an idle Claude Code seat, Enter did not land, and the words sat at the prompt | a real session | The connector no longer types into an adapted session |
| `ancestorPid` matched the hook's own path, because it holds the provider's name, so a dead shell's pid went into `adapter.json` | a real session | Program name only |
| `--experimental` writes `experimental: true` into `~/.copilot/settings.json` for good. My probes did this to this account | me, from the second probe | Removed from the account. The installer sets the narrower `enabledFeatureFlags.EXTENSIONS`, and no launcher passes the flag |
| Codex's TUI stops at "Hooks need review" while any hook on the account is modified, and 12 of the kit plugin's are | a real session | `--also-trust-kit-plugin`, run in the release |

## My expectation against what came back

E1 had the class and missed the form. E2 was wrong in form and right in effect. E3 stands unverified. E4 was not confirmed. E5 is low, as predicted. E6 was confirmed. E7 was confirmed and worse than I thought. E8 was not checked. I predicted no finding in whose-mission checks, inside "the grant paths": that was wrong, because R17 found it. R1, R3, R5, R6, R8, R9, R10, R11, R12 and R13 I did not predict.

## Still open

- `/missions` in the app shows no correction's progression. The connector's page, `mission_status` and `get_run_result` do. The app's page needs a :3335 build, which a release of the connector does not.
- Pi during real compaction and a person's real abort: adapter side tested on a fake only.
- Codex as user role through `turn/steer`: not built.
- A steer can name words that a `grep` also holds (R3): a person reads the action.
