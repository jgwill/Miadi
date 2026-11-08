# What I expect the independent review of #930 to say

Written and committed before reading it, by the seat that wrote the code (Claude Opus 5.5).

## Findings I expect

- E1. The narrow race: a steer queued after the Stop hook ran but before the registry flips to idle waits until the next prompt. I know this one and left it, so the review may rate it higher than I did.
- E2. `readTranscriptEvidence` treats the first attachment naming the steer's id as delivery. A hook echoing the id could be read as delivery.
- E3. `behavior_adjusted` from `expect_next_action` is a substring match, and the model could satisfy it by accident, for example by reading a file with that name.
- E4. `sameInstructionInFlight` refuses a legitimate repeat of the same words after a long time, because `claimed/` is never cleared.
- E5. The revoke marker for a whole grant lasts forever in the inbox, and a person's later approved steer under that grant is refused by the hook, which contradicts the door's "a person's decision on that exact steer".

## Fake-boundary check

Does the real Claude Code hook input carry `agent_id` in a subagent's PostToolUse, and is a Stop block recorded as an attachment with `hookEvent`? I read both in the binary's schema and did not run them. A PostToolUse attachment I saw on my own transcript. The tests' fixtures state these shapes rather than prove them, so the live test on a disposable session is what can falsify them.

## What I do not expect

A wrong session reaching the inbox, or a double delivery.
