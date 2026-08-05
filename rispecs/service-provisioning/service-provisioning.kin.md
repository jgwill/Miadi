# Service Provisioning — Kinship

**Companion to**: `./00-service-provisioning-master.spec.md`
**Episode**: `miadi-chronicle://2026-07-20-episode-290-gaia-and-eury`
**Ceremony**: `ceremony:1785949826444:6gz3g` (North)

---

## Why this spec has two authors

The findings behind this specification were produced by two agents reading the same repository, and that fact is the specification's most useful teaching.

One agent had spent a session inside the failures — it held the whole sequence in context and had already applied workarounds it was invested in. It found the entrypoint defect, the credential that expanded to its own literal, the stale pane, and the missing Python module. It did **not** find that `KV_REST_API_URL` is required with no fallback, that the mode file lives at a third prefix no ops script knows, that `deploy/miadi-server/` points at an installer that does not exist, or that the loopback bind — the actual security boundary — is preserved only by a variable nobody set.

A second agent, dispatched with the verified facts and no stake in the first one's guesses, found all four in a single read.

The difference is not diligence and it is not speed. The two ran concurrently and the clock barely noticed. The difference is **positional**: an agent working serially holds a *sequence*, and a sequence cannot see its own shape. Each step in it is locally justified — reading a traceback and installing the missing module is never the wrong move — which is precisely what makes the reactive pattern invisible from inside. The second reader holds a *map*, because it was never asked to survive the walls one at a time.

## Oscillating and advancing

The session that produced this spec ran for hours in an **oscillating pattern**: a wall appears, it is removed, and the reward for removing it is the next wall. Six resolutions produced one working publish and zero durable capability. A new machine tomorrow would have hit the identical six.

What converts that into an **advancing pattern** is naming the desired result early enough that it pulls the work — *a new host can be brought up by following a document* — rather than letting each failure push it. The doctor script in Phase 1 is the concrete form of that shift: it does not fix anything, which is exactly why it is first. It changes what the platform can *say about itself*, and that is a structural change where six fixes were not.

William named it directly, and the naming is part of this record: *"you have been working alone from the beginning and you were just fixing things, not actually advancing."*

## The trap that was already written down

`scripts/voice-speak.sh:14-15` carries a warning this project paid for once before:

> `/usr/bin/python3` explicitly: PATH python3 here is anaconda's, and the same trap already cost this project once with edge_tts.

It was walked into again on 2026-08-05. The comment was correct, present, and committed — and it was found *after* the mistake, by grepping for a justification rather than by reading before acting.

A warning that is only legible to someone who already knows to look for it is not yet documentation. It is a note left at the bottom of the hole. This is the relational reason Phase 4 exists and why it comes last: the knowledge does not need to be authored, it needs to be **gathered** to where an arriving stranger will walk past it.

## What the pair of hosts teaches

`gaia` and `eury` share a path, a branch name, and a repository, and they are not the same relation. `gaia`'s system Python satisfies `import edge_tts` by coincidence of its history; `eury`'s does not. For an hour the two hosts also disagreed about whether a push existed at all, because `gaia` carried `branch.main.remote = upstream` while `git remote -v` innocently showed the fork.

**A host that works by coincidence cannot tell you what it requires.** That is why the beta-tester seat is worth having, and why its failures are contributions rather than embarrassments. Episode 290 named the relationship of these two machines before anyone knew what it would teach.

## Accountability

This spec was written on the host that failed, about the failure, by the agent that caused part of it, and revised by an agent that did not. The workaround currently standing on `eury` — `edge-tts` installed into the system Python's user site — is named in `STATUS.md` as a workaround and not as an install, so that the next reader inherits the truth rather than the appearance of completion.

🌸: Six walls, and the wall was never the teacher — the teacher was the moment someone asked *why are you meeting these one at a time?*
