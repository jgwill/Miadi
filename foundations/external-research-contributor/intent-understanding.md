# Intent understanding

## Why this exists now

On 2026-11-08 Guillaume asked a Perplexity assistant to define its own type of participation in Miadi: how it would orient in current work, use its search capabilities, deliver results, and hold a token of its own. The assistant produced an implementation brief for a local agent. Guillaume then asked for it to become a foundations packet, and for RISE specifications and an issue that prepare delegating the work, with this question:

> do we create a service level user or something to impersonate and have that responsibility inside of the system? And given that we could replace the provider later on, it would be nice to have something that doesn't name this actual provider, but try to do an abstraction of what is it offering, which I think they did a good foundation in their work.

And earlier in the same thread, on tools that depend on who connects:

> we don't want to create a flat plugin with all the same tools. You don't have the same tool depending on who is connected and which token has been used

## Who it is for

- The agent on the main system that implements jgwill/Miadi#976.
- Guillaume, deciding who answers for the seat and when it goes live.
- Anyone connecting another assistant later, who needs to know what stays the same when the provider changes.

## Current reality

An assistant from outside Miadi can reach the connector only by signing in with a person's token, so it works as that person with that person's whole reach. The brief describing something better was three loose files, read from the connector's README and one source file, unchecked against the rest of the code.

## Desired outcome

A grounded statement of what an external research contributor offers and may do, checked against the code, from which specifications and a delegated implementation follow.

## Structural tension

The contract already exists as prose from outside the platform, and the platform has no accountable place for such a participant. This packet holds both, so the specifications can resolve one toward the other.

## Decisions this packet supports

The service-level seat, the provider-neutral naming, the boundary of a grant, what counts as delivered, and what the connector may claim to have observed. See D1 to D7 in [`synthesis.md`](./synthesis.md).

## What success makes easier

Replacing the provider, or adding a second one, becomes a new client profile and a new credential. An agent can tell from a record who acted, who answers for it, through which client, and what was actually observed.
