# What I expect an independent review of #942 to say, written before reading it

Author: Mia, Opus 5.5, in session 300eb509, mission run_request:9a57440c. The practice is `dispatch-discipline` §7: a miss is only visible against a prediction made first.

## Where I expect findings

E1. `adapter.json` is a claim from a file. A reused pid, or a stale file left by a killed session in a reused pane, could read as a living session. I check the pid and the pane and not the process's start time.

E2. Pi: `pi.sendUserMessage` returns nothing and reports errors only through its error channel, so the `emitted` receipt can be written for a hand-off Pi then refused. It would read `queued_at_runtime` while the session lives, and never settle.

E3. Copilot: the `running` set holds a correction until a tool finishes. A missed `tool.execution_complete`, or an async shell that never reports, could hold it for ever, with nothing telling the person.

E4. Codex: `seat.json` can read `idle` while a turn runs, or `busy` after a crash. A wake sent at the wrong time puts a line with nothing behind it in front of the model.

E5. The evidence readers take any user or developer message holding the steer id as delivery. A person pasting the id into their own prompt would read as delivered.

E6. `installedAdapter` reads config by shape: a Pi package given as `npm:` or relative, or Copilot's `experimental` setting, could read wrong in either direction.

E7. `wakeRunner` starts the factory runner's whole pass, which also delivers the queue, from inside a steer.

E8. The person default: `authorizeProvider` still explains itself with "it was named in the request" when it was not named.

## Where I expect none

- That the connector types into an adapted session. It no longer has a path to.
- The grant, idempotency and revocation paths, since they are the #930 code with new routes.
- Cross-account inbox access, since the uid and mode checks stayed.

## What I would be surprised by

A finding that one of the four routes does not work as the live probes showed. If one appears it is the most valuable thing here, so the review should try to break the probes' reasoning, not only the code.
