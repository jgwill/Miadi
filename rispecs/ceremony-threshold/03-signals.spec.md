# Signals

> Part of `SPEC.md`. Rule G8. Ava's deliverable L5, the trigger rule. Statuses are read as `README.md` says.

## Desired outcome

When a feeling rises while a person works in a ceremony, something tells it, the telling is an event the factory can carry, and it carries none of the person's words.

## The rule, in five steps

Resolved.

1. A signal rises.
2. It becomes an event.
3. The event goes to the agent at the root.
4. The agent at the root makes a discreet offer.
5. The person chooses: stay, or make a detour to the hearth (`04-use-preference.spec.md`, `05-scenario-from-feeling-to-return.spec.md`).

## The signals

E stands for event.

| signal | what raises it | who captures it | status |
|---|---|---|---|
| the word | what the person says, when they name a feeling or let it show | the agent at the root, present as discreet witness. The working companion can also raise it when it notices | resolved |
| the tone | how the person says it, in the voice | Songbird: `@miadi/songbird` 0.1.2 and `@miadi/songbird-ui` 0.1.1. It reads the key and intonation of a sung phrase today, and does not read the tone of a person at work | named (given). On the person's consent (proposed) |
| the decision | the person asks for it: "I am going to the hearth" | the agent at the root | resolved |
| the drum | a movement made with the drum, or a particular way of striking it | the drum's sensor | waiting. Exploration only, not a specification |

- **E1.** Any one of the first three is enough.
- **E2, given.** The drum gesture is noted as a possibility and is not specified. It marks a moment for oneself, or for a brother one listens to, so that his agent receives it.
- **E14, proposed.** In the second case consent is needed. The signal reaches the other person's agent only when that person seated us in that ceremony.
- **E3.** A signal starts one thing: the agent at the root considers an offer (below). It never starts a detour by itself.

## The event

Proposed, in the terms of Episode 548 (miadi-chronicle://548, `foundations/broker-adapters/README.md`).

- **E4, given.** Each signal creates one event (G8).
- **E5.** The envelope is the `MiadiEventEnvelope`. Four names are proposed:
  - `ceremony.signal.raised`, with `kind`: `word`, `tone`, `decision` or `drum`
  - `hearth.detour.opened`
  - `hearth.detour.closed`
  - `threshold.crossed`
- **E6.** The payload carries references, not words, as Episode 548 asks of every event. Here it never carries the words of the feeling, and no reading of what the feeling is. Its fields: `type`, `kind`, `session_id`, `ceremony_id`, `participation_id`, the person as a reference, `confidence` for the word and the tone, `idempotency_key`, `correlation`.
- **E10.** Order: `hearth.detour.opened` and `hearth.detour.closed` follow the `family` scheme, a cycle whose order counts. The partition key is the correlation, which is the work session. The signal, the detour and the return then stay in order together.
- **E7.** Mail uid 327 says "fournisseurs d'événements". Ava corrects the word in L5: Episode 548 says **adapter**. In the wheel "provider" already means where records are kept (`@medicine-wheel/storage-provider`). The port is `Publisher` (`@medicine-wheel/events/publish`), and an adapter links it to one destination.
- **E11.** The destination is local only. These events leave for no outside adapter (Cloudflare Queues, Hookdeck), even though they carry references only. That a feeling rose in a session is already personal information. It is the reasoning of Episode 548 on possession, applied more strictly.
- **E8.** The one recipient is the person's agent at the root. The companion of the ceremony does not receive the event.
- **E9.** These files proposed other names until L5 arrived (`hearth.signal.raised`, `hearth.passage.proposed`, `hearth.passage.chosen`, `hearth.passage.returned`). Ava's four names replace them. An offer and a choice to stay create no event of their own.

What was checked on 2026-12-03, at jgwill/medicine-wheel `dfbcbc6`:

- **E15, Mia.** `src/events/src/catalog.ts` holds 32 names. None names a signal, a feeling, a hearth or a threshold, so Ava's four are free. Their form fits the catalog: `familyOf` reads `hearth.detour` as the family of the two detour facts.
- **E16, Mia.** The envelope already says whether content travels: `privacy.content_included`. For these four it is `false`.
- **E17, Mia.** That catalog is the wheel's, and the wheel reports what it commits. A signal is raised by an agent in a session. Which producer writes these events, and in which catalog they are declared, is to be named when they are built.
- **E18, Mia.** The factory's ledger of facts (`/srv/miadi/events/ledger/ledger.jsonl` on gaia) is one file that every agent session of the machine's working account can read. A signal written there would reach more than the agent at the root. E8 and E11 need a place the working companions do not read (Q20 in `STATUS.md`).

## The discreet offer

- **E19, given.** It is discreet and does not interrupt the exchange (G9).
- **E20, proposed.** Its form is one line, or a small mark in the cockpit. In voice it is a short sentence, at a pause.
- **E12, proposed.** It is checked against the present. Before offering, the agent checks that the offer still has its reason: the feeling may have passed, or the person already speaks of it. Staying silent is a good outcome.
- **E13, proposed.** Once per signal. When the person declines, the agent does not come back on the same signal.
- **E21, resolved.** It follows the person's preference. With `stay` or `detour` the agent offers that path in one sentence. With `ask` it offers both.

## The two paths

Resolved. The detail is in `05-scenario-from-feeling-to-return.spec.md`.

- **Stay.** The person talks about it where they are, in front of the working companion, then the work resumes. What is said is then part of the session, because the person chose to say it there.
- **Detour to the hearth.** A session is born in the hearth, the agent at the root accompanies, then the person comes back exactly where they were. Nothing comes back into the work session without crossing the threshold.
