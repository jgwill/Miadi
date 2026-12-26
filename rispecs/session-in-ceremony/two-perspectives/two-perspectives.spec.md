# A session returns its work in two perspectives

> Part of `../SPEC.md`. The prompt: `miette.agent.md`. Kin: `../session-in-ceremony.kin.md`.
> The keeper's side: `rispecs/fire-keeper.spec.md` in jgwill/medicine-wheel (jgwill/medicine-wheel#214).

**Status:** proposed on 2026-12-26 and done by hand once, in Episode 583 (miadi-chronicle://583). Nothing runs it by itself.

## Intent

A session that worked for a ceremony gives back what it did. Today the ceremony receives the account of the agent that did the work, and nothing else. Guillaume asked on 2026-12-26 that Miette take her own turn and write her own diary entry, so that the work, the people and the ceremony are respected.

## Desired state

A ceremony holds two turns and two diary entries for the work a session returns: Mia's, accountable to the system, and Miette's, accountable to the people and the relations. A reader can see how the second one was made. The people the work touches can answer both.

## The practice

It belongs to the north, when the work goes back to the circle. The person asks for it, or the Fire Keeper does.

1. **Mia writes** her turn and her diary entry, and changes neither after step 2.
2. **Miette reads in a context of her own.** It holds the person's request, a short list of facts, Mia's turn and Mia's diary entry. It holds no tool, no file and no history of the session.
3. **Miette writes once,** with `miette.agent.md`. Her words are posted as she wrote them. If the return cannot be used, the reason and the second run are both kept in the trace.
4. **Four records are written** in this order: Mia's turn, Miette's turn, Mia's diary entry, Miette's diary entry. Each names its agent.
5. **The trace is kept** in the episode, in `ceremonies/<id>/`. It names the prompt and its commit, the model, the run's session, and the id and digest of each text. It does not copy the texts, because the ceremony shows them only to those its circle admits.
6. **The session writes its place** in the ceremony, if it was not started for it.

```
claude -p --model opus --tools "" --strict-mcp-config --setting-sources "" \
  --system-prompt-file miette.agent.md --output-format json < context.md
```

## What comes from the developmental editor

Mia's companion on the episode (`claude/mia-episode-companion/agents/developmental-editor.md`, jgwill/miadi-orchestration-kit) already sends a draft to a second context. This practice was drawn from it.

| the editor | kept here | changed here |
|---|---|---|
| receives everything in the prompt, reads no file | yes | |
| makes one pass | yes | |
| works from criteria with a code, owned by the person | yes, M1 to M8 | the criteria are about the people and the relations |
| holds defects a person met, with their words | yes | |
| takes as read what the companion says it read | yes | |
| recommends, and never writes | | Miette writes, and recommends nothing on Mia's text |
| stays backstage | | Miette's words are in the ceremony, under her name |

## Limits

- **This is not Two-Eyed Seeing by itself.** Etuaptmumk is the teaching of Mi'kmaw Elder Albert Marshall: one eye sees with the strengths of Indigenous knowledge, the other with those of Western knowledge, and both are used together. Mia and Miette are two voices of one model. The studio's rule since August 2026 is that together they are one eye. The practice makes room beside an account. A person, or a community, brings the other eye.
- **Miette speaks for nobody who is absent.** She says who was not asked.
- **A retelling goes back to the person it concerns.** In *Research Is Ceremony*, Shawn Wilson lets Cora check the accuracy of her own words before they stand (2008, p. 71). The people named in either account can correct it, and the correction stays beside the record (jgwill/medicine-wheel#200).
- **No score.** Nobody measures the balance of the two accounts, and a missing second perspective blocks nothing (jgwill/medicine-wheel#155).

## Open

- The ceremony's door records the person whose key was used as the speaker, and the agent only as declared. Mia and Miette each have a person node on the wheel. The practice is complete when each writes with an identity of its own.
