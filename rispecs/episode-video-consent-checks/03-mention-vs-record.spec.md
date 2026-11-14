# 03 — Mention vs record

## Desired outcome

A person mentioned in the sources behind a video is never treated as a person on the video. The upload never waits on a mention. A person actually on the video is always asked.

## Current reality

The template's consent check does not say what counts as being on the record, so it flagged Jerry for the Convergence upload although he is only mentioned in the eight transcripts behind the video.

## Definitions

- **On the record**: the person's voice or image appears in the video itself, or the person is named in the video's description as a speaker or a participant.
- **Mentioned**: the person's name appears in a source behind the video — a transcript, a notebook, a mailbox, an episode page — and nowhere in the video or its description.

## Rules

1. A mention is not a reason to hold back. (Ruled by Guillaume, 2026-11-07, jgwill/Miadi#962.) The agent records the mention by role and does not ask for agreement, does not flag it to Guillaume, and does not hold the upload.
2. A person on the record needs agreement before a public share. Agreement is recorded with who said it, when, and where.
3. A person on the record without recorded agreement: the video goes up as unlisted until they say. The agent says so plainly in the record; it does not ask Guillaume to decide for the other person.
4. The classifier cites its evidence. For each person named in the sources, the agent reads the video itself and the description, and records the timestamp, the transcript line, or the description line that settles the classification.
5. When the agent cannot tell whether a person is on the record or only mentioned, it says so plainly and asks one question — to Guillaume only when the person is Guillaume's relation and no rule covers it. It does not guess, and it does not hold the whole upload on a guess: it names what is held and what is not.

## Creative Advancement Scenario: Convergence

**User Intent**: Guillaume uploads the Convergence video with its names, and the upload is not held on a question that was already ruled.

**Current Reality**: The eight transcripts behind the video name Jerry — the hour was his learning hour, and his name runs through the conversation. The video itself quotes the hour without names. Its description names no person as a speaker.

**Natural Progression Steps**:
  1. The `Mention classifier` reads the video and the description, and reads the eight transcripts.
  2. It finds Jerry in the transcripts and nowhere in the video or the description, and classifies him as mentioned, citing the transcript lines.
  3. It records the mention by role — the person the hour was for — and does not flag it.
  4. The upload proceeds with the names as given.

**Achieved Outcome**: The video goes up, and Guillaume is never asked about consent for a mention.

**Supporting Features**: The `Mention classifier` and the ruling it carries, jgwill/Miadi#962.

## Creative Advancement Scenario: A speaker without agreement

**User Intent**: A person who speaks in a video is asked before it is shared publicly.

**Current Reality**: The video carries a human voice, and no agreement is recorded for that person.

**Natural Progression Steps**:
  1. The `Mention classifier` hears the voice in the video and classifies the person as on the record, citing the timestamp.
  2. It finds no recorded agreement, and marks the video unlisted until they say.
  3. It writes the row into the `Check record` and says plainly whose agreement is missing.

**Achieved Outcome**: The video is not shared publicly without the speaker's agreement, and the missing agreement is named, not smoothed over.

**Supporting Features**: The `Mention classifier` and the `Check record`.

## Creative Advancement Scenario: Named in the description

**User Intent**: A person named in the description as a speaker is treated as on the record, because the description is part of the public share.

**Current Reality**: The description names a person as a speaker, although their voice is not in the video.

**Natural Progression Steps**:
  1. The `Mention classifier` reads the description line and classifies the person as on the record, citing the line.
  2. Agreement is checked and recorded the same way as for a voice on the video.

**Achieved Outcome**: The description never quietly puts a person on the record without their agreement.

**Supporting Features**: The `Mention classifier`.
