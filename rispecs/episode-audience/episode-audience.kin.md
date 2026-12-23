# Who sees which part of an episode, kin

> Speaks for `./SPEC.md` and `./asking.spec.md`.

## Who I am, where I come from

The specification of what each reader sees inside an episode, and of how a person asks to read more or to take part. It was written on 2026-12-23 by a Claude Code session in the `jgi` account, on a brief from Mia, the companion seat of Episode 587 (`miadi-chronicle://587`). The brief carries Guillaume's voice take of that morning.

## My relatives

| Relative | How we are related | Where it lives | What it asks of us |
|---|---|---|---|
| Guillaume's take of 2026-12-23, 06:30 | came from | Episode 587, take `261223063020` | That what a visitor sees is chosen, that a person with an account sees a minimum, and that they can ask |
| Episode 598, chapter 2 | came from, and holds the trial on real episodes | `miadi-chronicle://598/chapter-02` | That a change to the table here is told there in plain words |
| `@medicine-wheel/episode-vessel` | we rely on, and we propose a change to | jgwill/medicine-wheel | The table, `partOf`, `mayRead` and `projectEpisode` are made there first: an issue there, a release, then the new version here. It never imports `@miadi/*` |
| `packages/episode-vessel` | we rely on | this repository | It re-exports the wheel's package and adds nothing of its own |
| `lib/chronicle-audience.ts` (jgwill/Miadi#712) | we extend | this repository | A closed episode stays closed. A relation that names an episode the reader cannot open stays out |
| `lib/ceremony-access.ts` | we rely on, and we do not change it | this repository | It is the only answer for a ceremony |
| `EPISODE_HOLDING_KINDS` | we rely on | `packages/episodic-memory-schema/src/episode-holdings.ts` | A new kind of holding gets its row in our table in the same change |
| `rispecs/screenwalk-entry-door/13-portal-audience-projections.spec.md` | we took its method | this repository | An answer is built from an allow list, and names nothing it leaves out |
| `rispecs/episode-participants/` (jgwill/Miadi#1092) | walks beside | this repository | It calls a member the person seated in the Root Circle. Here a seat in any circle of the episode opens the parts. Its D2 lets every signed-in person who may open the episode read its comments, and our table gives comments to a seat. If our table is accepted, D2 changes with it |
| `rispecs/research-participant/` (jgwill/Miadi#976) | walks beside | this repository | A guest agent's seat and its grant are specified there |
| `lib/account-proposals.ts` (jgwill/Miadi#887) | we took its model | this repository | An ask waits for one person, and nothing leaves before they answer |
| jgwill/Miadi#950 | walks beside | GitHub | It makes a new episode start closed. We say what a closed or a public episode shows |
| jgwill/Miadi#635 | we propose to replace a part of it | GitHub | It made an episode's open questions readable by everyone. Q2 asks Guillaume whether that stays |
| jgwill/Miadi#962 | we keep its ruling | GitHub | Naming a person is not a release, so no part is hidden for that reason |
| jgwill/Miadi#1237 | walks beside | GitHub | It shares one report with a person or a circle. A part shown to one person is close to it, and the build should look for one record that does both |
| jgwill/Miadi#1238 | relies on us | GitHub | An agent reads what the person it serves reads |
| `@miadi/chronicle-tui` and `@miadi/connector` | rely on us | `packages/` | They read through the same rule, and are told before a part stops answering |
| Agents that work with an ordinary account | rely on us | the wheel | They lose files on the day the rule is turned on, unless they are seated first |
| Guillaume | holds decisions | | Q1 to Q6 of `SPEC.md` |

## Harmony

A person who is refused something can always ask, and a person always answers. An author who opens an episode knows what a stranger will read in it before the stranger does.
