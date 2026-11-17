# ElevenLabs Avatar-Video Provider

> Provider-specific RISE stub for jgwill/Miadi#1034, under the provider-neutral
> capability proposed in `01-provider-contract.spec.md`.

## Intent

Let an episode workspace submit a clip prompt to ElevenLabs when the API
supports the avatar-video workflow used by the human, then retain the returned
clip as a take of its source segment.

## Desired State

The adapter translates the provider-neutral job contract to the verified
ElevenLabs API. Its host supplies credentials from a secret store; no token is
written to a repository. The result carries enough provenance to identify the
prompt version, provider, model, duration, and content digest, while the
episode's take reference remains provider-neutral.

The first pilot is Episode 44, segment 3, “Words that commit,” compared with a
take made by hand in the web app (jgwill/Miadi#1034).

## Current Reality

jgwill/Miadi#1034 says the avatar-video API, accepted inputs, job lifecycle, webhook
events, and per-clip cost are unverified; no API token or prototype exists.
The host secret name proposed by that issue is `MIADI_ELEVENLABS_API_KEY`.
No provider behavior is assumed by this stub.

## Structural Tension

The human can make avatar clips through the web app, but an episode workspace
cannot yet request the same work through an API and retain a traceable take.
Encoding the web app's behavior as a contract before verifying it would make
the first adapter a guess rather than a provider implementation.

## Path

1. Verify the official API endpoint and whether it produces the avatar video
   used in the web app; record accepted inputs and limitations.
2. Verify authentication, pricing, status retrieval, terminal states, webhook
   availability, event authenticity, and retry semantics from official sources.
3. Map only verified behavior to the provider-neutral contract; document any
   capability the provider cannot meet.
4. Keep credentials in the host's secret store and bytes outside git. Bind a
   successful result to its source segment and commit the take record.
5. Run the Episode 44 pilot and compare its output with the hand-made take.

## Boundary

This spec does not assert that ElevenLabs supports avatar-video generation by
API, sends webhooks, or uses any particular signature scheme. Until verified,
the adapter and its completion mechanism remain proposed.
