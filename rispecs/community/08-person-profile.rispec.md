# Person Profile — Miadi Community Layer

> **RISE Framework Specification** | v0.1 (2026-11-19, proposed)
>
> Layer: `community/people` | Depends on: `04-community-circles.rispec.md`, `02-roles-permissions.rispec.md`
> Issue: jgwill/Miadi#1061. Its first version is built: `/people/<id>` (`app/people/[id]/page.tsx`, `lib/person-page.ts`).

---

## Desired Outcome

A person who meets someone in a talking circle can open a page about them and learn how they are related: the circles and ceremonies they share, what each has given the other there, and what the person chose to say about themselves. A human and an agent each have such a page, and what is on it is decided by the person it describes.

## Structural Tension

### Current Reality (2026-11-19)

- `/people/<id>` shows a signed-in reader four things: the name, whether a human or an agent, the circles both sit in, and the latest ceremonies of those circles. A turn's speaker, an `@Name` in a turn and a `miadi-person://` chip lead there.
- What a person node holds beyond that (email, role, status, tokens, `github_handle`) is read by admins only. The person has no place to say who they are.
- What people give each other in a circle is recorded: turns, answers (makes sense, does not make sense, reply), relational reactions (brings light, helps us grow, I sit with this, gratitude), witnesses, diary entries. It is recorded per ceremony. Nothing gathers it per relation.
- Every circle holds `hide_engagement_metrics: true`.

### Desired Outcome

The page holds the relation between two people, with no score. What it shows of the person is what they chose to show.

### What Drives the Advancement

Each circle a person sits in adds to what two people share, so the page grows as they keep sitting together. It ranks nobody, so reading it gives no reason to count turns.

## Screens

### Person Page (`/people/<id>`)

What a reader learns about one person and how the two of them are related.

- **Layout:** `PersonHeader`, then `ChosenWords`, `SharedCircles`, `WhatPassedBetweenUs`, `SharedCeremonies`.
- **Behavior:** a reader who is not signed in is sent to sign in and back. A deactivated person, or an id that names no person, reads "No one active on the wheel holds this address". The reader's own page says so and offers `ChosenWordsEditor`.

## Components

### PersonHeader

- **Behavior:** the name, a human or an agent as a glyph (`UserRound`, `Bot`), the short id with the whole id in `title`. For an agent: the person who holds its seat, when the wheel names one, and its own page.
- **Styling:** the page title, a `miadi-facts` line under it.

### ChosenWords (built: no)

- **Behavior:** what the person wrote about themselves: a few lines, the languages they speak, how they prefer to be addressed, and any address they choose to show (a GitHub handle, a site). Nothing appears here that the person did not write or choose. Each field carries who may read it: the circles they share, every signed-in person, or the public.
- **Data:** stored on the person node under `metadata.profile`, written only through the person's own token.

### ChosenWordsEditor (built: no)

- **Behavior:** on the reader's own page, each field can be written, changed or emptied, and for each one the reader chooses who may read it. The change is a record (`person.profile_changed` in the audit vocabulary) and shows at once.

### SharedCircles (built)

- **Behavior:** every circle both sit in, as a row that opens the circle: its name, the person's seat (member, facilitator), the episode it serves. A circle the reader does not sit in is never named.

### WhatPassedBetweenUs (built: no)

- **Behavior:** per direction, what the two gave each other in their shared ceremonies: the turns of the other the reader answered or reacted to, and the reverse, as links to those turns. Names and links only, never counts, because every circle holds `hide_engagement_metrics`.
- **Layout:** four short lists under the four direction glyphs of `REACTIONS` (lib/turn-response.ts), and a fifth for answers and replies.

### SharedCeremonies (built)

- **Behavior:** the latest ceremonies of the shared circles, newest first, each with its state glyph (open, closed), its circle, its date, and whether both were present.

## Data

### PersonPage

`{ id, name, being, self, shared_circles[], shared_ceremonies[] }` (built, `lib/person-page.ts`). To come: `chosen` (the fields of `ChosenWords` the reader may read) and `between` (per reaction key and per answer kind, the turn ids each way).

## Kin

- **Came from:** Guillaume's message of 2026-11-19 (PDE `.pde/2611190736--cf5669e7-b566-4316-a7e4-6a96d6a7af6e/`), "a minimal viable for that like common shared talking circle with them, basic info and few other things".
- **We rely on:** `@medicine-wheel/community-identity` (`personFromNode`, `circlesOf`). `ChosenWords` needs a `profile` field there first: an issue in jgwill/medicine-wheel, a suite release, then the bump here.
- **Relies on us:** the person chip of `@miadi/reference-ui` (route from `lib/person-info.ts`), the chronicle-tui `@Name` completion (jgwill/Miadi#1058).
- **Holds a decision:** Guillaume, on which fields a person may show and to whom (Q1), and on whether an agent's page names the person who holds its seat (Q2).
