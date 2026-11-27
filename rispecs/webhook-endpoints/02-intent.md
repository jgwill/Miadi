# 02 — Intent: one rule for every door

**Tracking:** jgwill/Miadi#1111. Observations: `01-reverse-engineer.md`.

## Desired outcome

Whoever opens `app/api/webhooks/` sees every outside sender the factory listens to, one folder per provider and one door per source. They can tell from a path alone who signs the deliveries, where the URL is registered, and under which name the events are recorded in the factory event ledger. An agent that adds a provider writes its door from the rule without copying a neighbouring route. A reaction to an event is a subscription line, so a new reaction never adds a door.

The outcome exists when:

1. Every door is `POST /api/webhooks/<provider>/<source>[/<scope>]`, and nothing else is under `/api/webhooks`.
2. Every verified delivery is in the factory event ledger as `<provider>.<source>.<native event>` before anything reacts to it.
3. `app/api/webhooks/README.md` has one row per door, and the row is true.
4. No sender reaches the factory at two doors for one source.

## Current reality

Twelve doors from eight senders, named in nine ways, recording into four stores (`01-reverse-engineer.md`). The three newest doors share a shape: refuse without a secret, verify the raw body, record before reacting, answer with a JSON state. One door is under `/api/webhooks` (W1), and its URL is not registered anywhere yet. The URLs of the other eleven are registered at their senders.

## Structural tension

The factory now subscribes to providers' events (jgwill/Miadi#995, jgwill/Miadi#1108), and each new provider's door was copied from whichever route was nearest. The newest doors already agree on how a door behaves. Nothing yet says where a door goes or what its events are called, so each new door repeats the choice.

## Beloved qualities

These are the qualities of the newest doors that the rule keeps:

- **A door fails closed.** Without its secret it answers 503 and reads nothing (W6, W10, W1).
- **A door verifies the raw body**, never a re-serialized one.
- **A door records before it reacts.** It writes the ledger first and dispatches second, so a retry finishes a dispatch that was cut short (`@miadi/hooks-gateway`).
- **A retry is recorded once**, keyed on the sender's own event or delivery id.
- **The route's header comment is its contract**: what it answers, with each status code.
- **The provider's name stays at the door.** The references a door writes for the rest of the factory do not name the provider unless the fact is the provider's (W6, `lib/media-generation.ts`).
