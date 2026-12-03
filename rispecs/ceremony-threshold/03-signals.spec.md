# Signals

> Part of `SPEC.md`. Rule G8.

## Desired outcome

When a feeling rises while a person works in a ceremony, something tells it, the telling is an event the factory can carry, and it carries none of the person's words.

## The three signals

E stands for event.

| signal | what raises it | where it starts from | state |
|---|---|---|---|
| the word | a word the person says or writes | not stated | named as a signal. Its rule is awaited |
| the tone | the tone of the person | Songbird: `@miadi/songbird` 0.1.2 and `@miadi/songbird-ui` 0.1.1 | a starting point. Songbird reads the key and intonation of a sung phrase today, and does not read the tone of a person at work |
| the person's decision | the person asks for it | the page or the session the person works in | specified |

- **E1.** Any one of the three is enough.
- **E2.** A fourth signal is in exploration only: the drum gesture of the musical companion. It is noted here as a possibility and is not specified.

## The trigger rule

> **Ava's deliverable lands here:** the trigger rule. It says which word, which reading of tone, and what each signal starts.

- **E3.** Until it arrives, a signal starts one thing: the agent at the root proposes (R11), and the use preference applies.

## The event

- **E4.** Each signal creates one event (G8). It is a fact in the vocabulary of Episode 548 (miadi-chronicle://548): one CloudEvent, received by the factory's ledger and keyed by its `source` and `id`.
- **E5.** Proposed name: `hearth.signal.raised`. Proposed fields: `kind` (`word`, `tone` or `person`), the person, the session, the ceremony, the time.
- **E6.** The event carries none of the person's words and no reading of what the feeling is. Episode 548 asks of every fact whose words travel with it, and here none do.
- **E7.** Mail uid 327 says the events are distributed "selon les fournisseurs d'événements de l'épisode 548". Episode 548 has chosen no broker, so this file names no provider. Subscriptions follow `../events/01-factory-fact-subscriptions.spec.md`.
- **E8.** Until the trigger rule says more, the one subscriber of a person's signals is that person's agent at the root (Q15 in `STATUS.md`).
- **E9.** Three more facts tell the rest of the passage. They are proposed in `05-scenario-from-feeling-to-return.spec.md`: `hearth.passage.proposed`, `hearth.passage.chosen`, `hearth.passage.returned`.
