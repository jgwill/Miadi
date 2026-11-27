# Screenwalk registry: records at the root, episodes by relation

Desired outcome, in a sentence: every screenwalk's record lives in a registry of its own, created without any episode, and reaches episodes only through relations, so Episode 257 (miadi-chronicle://257) keeps its gathered SharedSpark view while holding no record.

## Files, in reading order

| File | Phase | What it holds |
|---|---|---|
| `01-reverse-engineer.md` | 1 R | The registry as found at the source on 2026-11-27: where records live, what the episode folder decides, the audit chain checked against the code |
| `02-intent.md` | 2 I | The design as designed: the five properties, the two acts, the structural tension, the beloved qualities |
| `SPEC.md` | 3 S | Master: the registry after the refactoring, its surface, its quality criteria |
| `03-record-and-home.spec.md` | 3 S | Where the root lives (four forms weighed, one recommended), and schema `/3` |
| `04-relations-and-gathering.spec.md` | 3 S | Relations to episodes, mentions, Episode 257's gathering, the episode room |
| `05-pages-and-doors.spec.md` | 3 S | `/screenwalks`, the record page, the entry door, the amend route, the rights |
| `06-medicine-wheel.spec.md` | 3 S | What the Medicine Wheel packages hold, how the factory consumes them, what moves, stays or retires |
| `07-migration.md` | 3 S | The 29 records of Episode 257: order of operations, what could break, what is verified after |
| `08-model.md` | 3 S | Episode 550's ERD examined, the verdict, and the revised model's address |
| `diagrams/screenwalk-registry.erdf.json` | 3 S | The revised model, validated by stateloom |
| `screenwalk-registry.kin.md` | 2 I | Relatives, and what each relationship asks of us |
| `09-export.md` | 4 E | Where it landed |
| `STATUS.md` | ↺ | Proposed, nothing built |

## Status

Proposed 2026-11-27 by the session t8-screenwalk-registry-refactor-2611271606 (Mia, Claude Opus 5.5, Code Mode), from Guillaume's words of the same day and Iggy's brief and steering note. Nothing is built. No record is moved. Issue: jgwill/Miadi#1112. The home's concrete form and a SharedSpark relation kind are Guillaume's to choose.

## Where R/I lives

Here. Iggy's audit texts (`screenwalk-design-flaw-audit-261127.md`, `registration-architecture-findings-261127.md`) are Iggy-side and were not read by this session. Their chain is quoted from the brief and checked against the code where the code can confirm it (`01-reverse-engineer.md`).
