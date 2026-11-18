<!-- Draft for a human to send: jgwill/Miadi. Not created: no consent was given for the creation act. -->
Title: A person's request for a teaching reaches the circle, and stewards and reviewers can carry it through writing, revision and the glossary

## Context

- On 2026-11-18 a story keeper (Tushell) asked for a teaching on /teachings and got "The circle has not heard it (The ceremony is open to its circle's members.)", again on "Say it in the circle". Cause: `speakRequest` in `app/teachings/lib/teachings.ts` spoke in ceremony 40af90ab-ffe7-4096-9bb6-b3804a7656ff, held in Episode 573's private Root Circle, and refused anyone with no seat there. The request stays `owed` in `teachings/requests.jsonl` of Episode 573.
- An admin met a request with no control. Nobody but the asker could say it again.
- The writing of a teaching had no steps, no criteria and no place where a role other than admin could take part.
- "explained in:" under What is explained led to teachings only. There was no glossary.
- Pages drew the dark palette with no dark ground, so a person on the light theme read pale text on white.

## Desired State

- A person who asks, or answers a paragraph, takes a seat in the circle that hears it and is told so before sending. When the circle still cannot hear, the page names the reason and what happens next.
- A steward chooses where each request is talked about (the teachings' circle, an existing ceremony, a new ceremony in a circle, a new circle), moves it through the writing stages, says it for the asker, and a reviewer writes notes and moves it between review and revision. Each act shows its plan first. Permissions are `teaching_steward` and `teaching_review`, given per person in /admin.
- /teachings/process shows the eight writing steps, the nine criteria and the prompt each step reads (`miadi/teaching/miette-<step>` in the Ceremonial project), editable by a steward.
- /teachings/terms and one page per term show the teaching's own defining sentence, where it is said, and the terms explained beside it.

## Action Steps

- [x] Seat on speaking, with reasons (`app/teachings/lib/teachings.ts`), 14 tests against an in-memory wheel.
- [x] Steward door and panel (`POST /api/teachings/stewardship`, `app/teachings/steward.tsx`).
- [x] Permissions in `lib/community/permissions.ts`; stages, held and note lines in `packages/teachings`.
- [x] Process page and prompt door; built-in prompts and criteria in `packages/teachings`.
- [x] Glossary pages; dark ground on every page of the section.
- [ ] Decisions D1 to D4 of `packages/teachings/PHASES-261118.md` (seating, role names, step and prompt names, Miette's own circle).
- [ ] Phases P2 to P6 of the same file, each as its own issue.
- [ ] Issue in `jgwill/medicine-wheel` for glossary vocabulary and a term graph (P3), before any upstream change.

## Structural Tension

A request for a teaching is the first act of a person with the factory, and it was refused for a rule the person could not see and no one else could lift, while the writing of the teaching had no place a reviewer or a steward could take part in.

## Related

- Specification: miadi-chronicle://573, `rispecs/teachings/teachings.rispec.md`
- jgwill/Miadi#966 (the explorer door this route follows)
- `packages/teachings/PHASES-261118.md`, `.pde/2611181222--e4f915db-2a54-4aae-b643-f8610a6ee9c6`
