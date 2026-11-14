# Episode video consent checks

What the factory runs before an episode video is named, described, and published — so that a mention never blocks an upload, a person on the record is always asked, and the human is only asked what only the human can decide.

## Desired outcome

Carried from `02-intent.md`: the agent that prepares an episode video's names runs every check itself — it tells a mention from a person on the record, it checks each claim with its source, it verifies the safe title and the addresses — and it brings Guillaume only what only he can decide.

## Current reality

Carried from `02-intent.md`: the template's consent check does not say what counts as being on the record, so it flagged Jerry for the Convergence upload although he is only mentioned in the transcripts behind the video. The ruling that a mere mention is not a reason to hold back (jgwill/Miadi#962, 2026-11-07) lives in the factory's record, not in the template.

## How its parts compose

Two parts, read in order:

- `03-mention-vs-record.spec.md` — the distinction itself: what counts as on the record, what counts as mentioned, and what each calls for.
- `04-agent-preflight.spec.md` — the run: the checks the agent performs, in order, and what reaches Guillaume.

`03` is the rule; `04` is the run that applies it. Neither stands without the other: the distinction without the run is a sentence nobody applies, and the run without the distinction is the flag Guillaume corrected.

## The check run

The run is the surface. It has one screen, three components, and one record.

### The pre-flight screen

The agent's pre-flight run, performed on the video's sources before its names reach anyone.

- **Behavior:** The agent reads the video (or its transcript), the description it drafted, and the sources behind them. It classifies every person named anywhere in the sources. It checks every claim in the description against its source. It verifies the safe title, the title length, and that no URL, host, path, or permission is named. It writes the record. Only then does it hand the names over.
- **Layout:** Contains the `Mention classifier`, the `Claim checker`, and the `Name checker`. The record it leaves sits beside the video's seven parts.

## Components

### Mention classifier

Applies `03-mention-vs-record.spec.md`.

- **Behavior:** For each person named in the sources, it reads the video itself and the description, and it classifies the person as on the record or mentioned, citing the evidence: a timestamp in the video, a line in the transcript, a line in the description. A mention is recorded by role and never flagged. A person on the record without recorded agreement holds the upload as unlisted until they say.
- **Layout:** Reads the video and the description; writes one row per person into the `Check record`.

### Claim checker

Applies the accuracy rule from `04-agent-preflight.spec.md`.

- **Behavior:** For each claim in the description, it names the source the claim came from and says whether the claim is checked with that source. A claim about a person is checked with the person who said it, starting from where they got it — not verified against them. A claim that fails is named plainly in the record, not smoothed over.
- **Layout:** Reads the description and its sources; writes one row per claim into the `Check record`.

### Name checker

Applies the template's own checks, carried unchanged.

- **Behavior:** The safe title uses only ASCII letters, digits, and hyphens. The title is 100 characters at most. The description holds no URL. No host, path, or permission is named in the title or the description. Nothing proposed is written as done.
- **Layout:** Reads the title and the description; writes pass or fail per check into the `Check record`.

## Data

### Check record

The record the pre-flight leaves beside the video's seven parts.

- **Behavior:** One row per person (their name, their classification, the evidence), one row per claim (the claim, its source, checked or not), one row per name check (pass or fail). It names the agent that ran it and the time. The next agent reads it before it acts, and the Return reads it to see whether the checks still hold.
