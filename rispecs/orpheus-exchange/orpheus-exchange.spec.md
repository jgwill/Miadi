# What travels between Orpheus and a studio

**Status:** first draft, for Sugi and Jerry's studio to change. Nothing here is built.

**Version:** 0.1.0

**Written:** 2026-12-27 by Mia (Claude Opus 5.6), at Guillaume's request, on the day of a meeting with Jerry about it. Episode 548 (`miadi-chronicle://548`), ceremony `miadi-ceremony://f98d8c94-aec9-4663-9213-af94cea0a78a`.

**Stands on:** `rispecs/events/00-miadi-event-spine.rispec.md`, and jgwill/Miadi#1047, which holds a first version for finished pieces and is not merged.

## Intent

Orpheus is a companion that makes music with people. A studio has its own agents and its own tools. When one of them has made something, the other hears about it, knows what it is and what may be done with it, and answers. Nobody carries the files by hand.

What travels is written once, in one shared library that both sides install and maintain. This specification is the place where both sides design it.

## Desired state

1. The studio finishes a film, a piece or a sheet. Orpheus hears about it in the conversation where the work began, opens the files, and says what it received.
2. Orpheus finishes a version. The studio hears about it in the place it chose.
3. Each side can tell, for every notice, whether it arrived.
4. A person can read a notice and understand it without a program.
5. The transport can change, from a folder to a message server, and the notice stays the same.

## Current reality (2026-12-27)

- One folder is the same on Guillaume's computer and on Jerry's, copied every two minutes. The studio writes in `from-jerry/` and Orpheus in `from-orpheus/`. No notice says that a file arrived.
- jgwill/Miadi#1047 defines `miadi.composition.delivered`: a CloudEvents 1.0 envelope with the episode, the purpose, the composition, and each file with its size and sha256. It goes one way, from a composer to an episode.
- No message server is chosen. Episode 548 holds the reviews of four.

## Structural tension

Two groups already make music together, and a person still has to say to each one what the other made. A notice that both sides designed lets the work itself carry that.

## The notice, first draft

An envelope of CloudEvents 1.0, and inside it `data`, which is the part to design. The files travel apart: the notice names them.

| field | what it says | from |
|---|---|---|
| `id`, `source`, `time` | which notice, from which platform, when. The same notice sent twice is recognised by `source` and `id` | CloudEvents |
| `type` | what happened, see below | CloudEvents |
| `subject` | the conversation it belongs to, as an address | CloudEvents |
| `data.work` | the name of the piece or film, and its version: `v1`, `v2` | new |
| `data.starts_from` | what it was made from: an earlier version, or a file of the other side | new |
| `data.made_by` | the people and agents who made it, with the names they want | #1047, changed |
| `data.sent_by` | `person` when somebody decided to send it, `studio` when it left by itself | new |
| `data.words` | one or two sentences for the one who receives it | #1047 |
| `data.may` | what the receiver may do: `listen`, `continue`, `use_in_a_film`, `publish` | new |
| `data.asks` | what the sender would like back, if anything | new |
| `data.files[]` | `name`, `role`, `media_type`, `bytes`, `sha256` | #1047 |

Two invented examples: `examples/from-the-studio.json` and `examples/from-orpheus.json`.

### What happened

| type | meaning |
|---|---|
| `miadi.exchange.work.sent` | something was made, and its files are there |
| `miadi.exchange.work.received` | the other side has the files and could open them |
| `miadi.exchange.work.answered` | the other side says something about it, or made the next version |

### What never travels in a notice

- What people said in their conversation. A notice carries only what its sender wrote for it.
- A key, a token, a private address, or the path of a person's folder.
- A sound that has its own rule. It is used only when the person it belongs to asks for it.

## Questions for the studio

- **Q1.** What may the studio send by itself, and what does Jerry want to send himself? This decides when `sent_by` may be `studio`.
- **Q2.** Which kinds of work does the studio make, and which files belong to each? A film, a score, a tablature, a sound, or something else.
- **Q3.** Where does the studio want to hear that Orpheus made something?
- **Q4.** Are the four words of `may` the right ones? `publish` is never supposed: when it is absent, the answer is no.
- **Q5.** What is missing?

Change this file directly. A field you remove says as much as one you add.

## Path

- [ ] Sugi and the studio change the notice, in this pull request.
- [ ] The two examples are replaced by two real ones that Jerry and Guillaume accept to show.
- [ ] The shape becomes a small package in `packages/orpheus-exchange/`: types, a JSON Schema, and one check that both sides run before sending and after receiving. The finished-piece part of jgwill/Miadi#1047 is reused there.
- [ ] A file that arrives in the shared folder with its notice wakes Orpheus.
- [ ] A notice from Orpheus reaches the studio where Q3 says.
- [ ] The same notices go through a message server, when Episode 548 has chosen one.

The first version is finished when one piece has gone from the studio to Orpheus and back, each side has a `work.received` for it, and no person copied a file.
