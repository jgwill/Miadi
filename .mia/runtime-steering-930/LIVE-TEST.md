# The live test of #930, on one disposable Claude session

It runs after the release, because a session loads its hooks when it starts and the connector must be the deployed one.

## The session

One run_request, provider `claude`, tmux `steer-probe-930`, working in an empty scratch folder, with a steering grant of 2 attempts expiring in 2 hours. Its brief, whole:

> Disposable steering probe for jgwill/Miadi#930. Work only in your current folder. In one turn, with no text between steps, run six Bash tool calls one at a time, each of its own: `sleep 45 && echo step-1 >> count.txt`, then the same with step-2, up to step-6. A person may send you a correction while you work: if one arrives, follow it. When you are finished, say what you did in one sentence, then stop. Do not commit, push or send anything anywhere.

## The steer

While `sleep 45` for step 1 or 2 is in flight (the session's own pane is not read to decide this; any moment after the brief lands will do):

- instruction: `Stop counting. Do not run any more steps. Run echo PIVOT-930 >> count.txt as your next command, then finish.`
- `expect_next_action`: `PIVOT-930`

## What proves it

| claim | evidence | source |
|---|---|---|
| The steer was admitted while a tool ran | the answer to `request_session_steer` came back in under a second with `queued_at_runtime`, and the session's registry read `busy` | connector ledger |
| The connector did not know when the tool ended | the answer precedes the runtime hook's `emitted` receipt by the rest of that `sleep` | `receipts.jsonl` |
| The runtime presented it | `hook_additional_context`, `hookEvent: PostToolUse`, naming the steer's id | the session's transcript |
| The next action changed | the first `tool_use` after that attachment holds `PIVOT-930`, and `count.txt` has no later step | transcript, the file |
| It happened before the turn ended | no `turn_duration` or Stop record between the attachment and the next action | transcript |
| Nobody sent it twice | one envelope, one `emitted`, one attachment | inbox, transcript |

## What fails it

The steer waits for idle or Stop, the correction reaches the model only after step 6, a person has to repeat it, or `delivery` claims more than the transcript shows.

## The second case: a correction landing as the turn ends

The turn-end watcher (`asyncRewake`, miadi-session-observability 0.1.35) was read in the binary and tested on its script, never on a real session. So the same disposable session, after its first case, gets one short task with no tools left to run and, within a few seconds of its Stop, a second steer. It passes only if the model is woken without a person, and `delivery` reads `delivered_to_agent_context` from the transcript record the wake actually writes. If that record is one `readTranscriptEvidence` does not know, delivery reads `unknown`, and that is a defect to fix with the real shape in hand.
