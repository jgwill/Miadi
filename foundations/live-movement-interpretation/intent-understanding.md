# Intent — Live Movement Interpretation

## The person's words (Guillaume, 2026-11-29)

> Is going to need to have an interpretation layer that has a bunch of movement. We will have
> trained an artificial intelligence, and the interpretation of the movement captured is going to
> be giving insight to the musical agent layer to be able to do interpretation on the fly and not
> as post-processing at the end.

> I don't know if this Wekinator Stata model, but obviously there are bunches of other models that
> could actually be used to run on the phone. So I'm thinking that basically we need to expand the
> scope here to search for what type of training we could do for the interpretation. [...] It's a
> method or whatever that is. It's a way to achieve the goal, but I don't think it runs on Android,
> so we'll have to find out whatever, if it's Python or Node.

> right now, the musical composition analyzes the movement, and sometimes it takes 15 minutes for
> the interpretation to come back. [...] if we are doing what a conductor would do in an opera, all
> the movement we do with the phone needs interpretation in a few milliseconds. But if we're
> talking of complex movement interpretation, that would be acceptable to have a latency of 1 minute.

The full input is kept in jgwill/miadi-orchestration-kit
`rispecs/orpheus-episode-companion/00-input-verbatim.md`.

## Why this exists now

The capture side is grounded and built (sibling packet, `@miadi/movement-conductor`). Until
2026-11-29 nothing heard what a trained model answered, and every reading of a movement ran over a
whole score after the performance, sometimes 15 minutes later. `@miadi/movement-interpretation`
now carries providers, a mapping and three tiers. It stands on choices (kNN, DTW, the tier budgets,
the mapping as data) that this packet must ground or correct.

## Desired outcome

A packet that lets the two contributors choose, with reasons, which ways of learning a person's
movement to keep (on the phone, on eury, or both), what each latency tier is held to, and how a
musical agent acts on an interpretation without slowing the fast path.

## Decisions it must support

| code | decision | held by |
|---|---|---|
| FD1 | which providers to keep beyond the built-in kNN and DTW: Wekinator, RapidLib, TensorFlow.js, a Python service, others the lanes find | Guillaume and Jerry |
| FD2 | what runs on the phone in Termux and what runs on eury | Jerry, after a device session |
| FD3 | the budget of each tier: reflex (milliseconds), phrase (seconds), composition (within a minute) | Guillaume and Jerry |
| FD4 | how the musical agent owns and changes the mapping while the person performs | Guillaume |
| FD5 | what consent a model trained on a person's body needs, and where it is kept | Guillaume, with the person |
