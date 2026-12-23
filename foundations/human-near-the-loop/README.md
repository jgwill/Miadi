# Human near the loop: who an agent asks, and when — foundations packet

**Date:** 2026-12-22 · **Method:** deep-research-foundations, minimal, written by Claude Code (Opus 5.5, jgi seat on gaia) at William's request · **Status:** initial · **Address:** `miadi-foundation:human-near-the-loop`
**Grounds:** Mia's review of 2026-12-16 (inquiry 5a92594e, miadisabelle/Etuaptmumk-RSM#315), the Jev study of Episode 564 (miadi-chronicle://564, `jev-study-261026.md`), Episode 587 chapter 8 (miadi-chronicle://587), and the session of 2026-12-17 to 2026-12-22 that built the fix and fell into the trap twice while doing it
**Feeds:** `@medicine-wheel/fire-keeper` 0.33.0 (jgwill/medicine-wheel#207), `scripts/firekeeper/act-decision.mjs` (jgwill/Miadi#753), choose-worker and the proposal scorer questions 0.4.0 (jgwill/miadi-orchestration-kit#265)
**Verification:** mixed. The factory records were read on gaia on the dates given. The outside sources are carried from the 2026-12-16 review, whose author read each page; they were not re-opened for this packet (`source-ledger.yaml`, `via`)

## The principle

An agent asks a person only about what belongs to that person and is not already settled. Everything else it does, and then it says what it did.

Before raising any question, the agent answers four things itself:

| # | it asks itself | if yes |
|---|---|---|
| 1 | Do the records already answer it (the person's words, a rule, a document with authority)? | act on the answer and cite it |
| 2 | Is the act the agent's own work, or done for the owner of the place it lands in? | act, and tell the owner what went out |
| 3 | Did the owner already put this work out (pushed, published, said)? | act, and tell them |
| 4 | Did a named person ask to be asked before this kind of act? | ask that person, and nobody else |

Only when none of these settles it does a person get a question, and then only the person the act belongs to. The kinds that stay with a named person whatever the number are few: a deletion, a credential, money, a new name people will see, another person's repository or words, an outside audience (Episode 564, S1). A question that is not of those kinds, can be undone cheaply, and does not stop the work is not a question: it is a step to take and report.

Each answer a person does give is kept as a ruling beside the decision it judged (Episode 564, S5). After twenty rulings in a class, the factory can say how often it would have decided as the person did, and the person sets the bar from that. This is what "near the loop" means here: the person is reached for what is theirs, and their answers teach the next decision, instead of being asked at every step.

## Context layer

**Terms.** *Ask*: a question that stops for a person's answer. *Notice*: telling the owner what was done, without waiting. *Gate*: a rule that turns an act into an ask. *Ruling*: a person's answer, kept with their words beside the decision it judged. *Human in the loop*: a person answers at every step. *Human near the loop*: a person is reached for what belongs to them, and every answer is kept.

**Fields.**

| # | field | discipline | what it gives this packet |
|---|---|---|---|
| 1 | When agents ask | LLM agents, software engineering | agents ask too often and stop too rarely, at the same time |
| 2 | Oversight as ritual | human factors, law and policy | a person kept in every loop gives false security and rubber-stamps |
| 3 | Relational accountability and firekeeping | Indigenous research methodology | whoever lights the work tends it to its close and answers to the people it touches |
| 4 | Calibration from rulings | decision modelling (the factory's Jev practice) | a bar set from people's answers, not assumed |

**Crosswalk.** `delegation-and-adjustable-autonomy/` names the opposite drift, *sub-help*: doing less than a go authorized and handing the rest back as questions. This packet names the step before it: asking at all. `multi-agent-systems-and-software-orchestration/` holds mixed initiative. The Wilson source (`/src/IAIP/sources/wilson-2008-research-is-ceremony/`) holds the relational reading.

## Intent understanding

**Current reality.** Agents in the factory raise gates on acts that are not theirs to gate and hand decisions to William that the records already settle. The Jev study counted 1,015 decision records, 10 rulings and 0 calibrations (F1); 45 of 113 cards reached William with no ruling kept. The bundled "does this need a person?" question read 0.42 to 0.61 on every task, a coin flip (F4). The rule "a repository that is not William's own" sent Jerry's own fork to William (Jev 0.92) and held three finished branches for a day.

**Desired outcome.** An agent settles what its records settle, asks only the person an act belongs to, and keeps every answer. William is reached for what is William's, and fewer times each month.

**Decisions this packet supports.** Any seat's choice to ask or to act. The fire-keeper act decision. The six trigger questions. The witness editor, which can flag a reply that hands an obvious step back as a question.

## The case: the session that built the fix

On 2026-12-17 a seat grew `@medicine-wheel/fire-keeper` so that it asks only the person an act belongs to and keeps each answer. It released 0.33.0, wired it into the factory, and ran Jev's open-question model on its remaining questions. The model answered `defer` on all eight: nothing stopped on any of them.

The seat then brought two of them to William anyway. One was whether a fork counts as its owner's. The review, GitHub's own rules and the new package all said yes, and the change was reversible. The other was whether to write a report, and nothing in the records asked for one. The answers came back tired: the first was obvious, and of the second: "are you trying just to address some questions that you could address by yourself?" Within the hour the seat changed the rule, checked it with Jev (Jerry's fork 0.92 → under 0.5, a third person's repository still 0.98), and released it. No question was needed.

What the seat misread: the model's `owner_kind` 0.91 says *whose kind* a question is. It does not say the question must be asked now. When the records argue one way, the act can be undone, and `defer` says nothing waits, the step is to act, record it, and let the person rule afterwards if they want to.

Around the fire: the cure for asking too much was written by an agent who then asked about it twice.

## Fields

### 1. When agents ask

On underspecified software tasks, some models never ask and others ask indiscriminately; the best setting reached 89% accuracy (Vijayvargiya et al., 2025). Across 17 models, abstaining trails acting by about 21 points (Liu et al., 2026). So needless asks and missed stops live side by side. Cutting one must be measured against the other.

**For Miadi.** A ruling keeps what the decision answered beside the person's verdict: a verdict "act" on an "ask" counts a needless ask, any other verdict on an "act" counts a missed stop. One ledger measures both.

### 2. Oversight as ritual

Policies that require human oversight of algorithms often ask people for oversight they cannot give, and let institutions avoid accountability (Green, 2022). Complacency and automation bias come from how attention is spent (Parasuraman & Manzey, 2010). The more a system runs itself, the less practice its operator has for the rare failure (Bainbridge, 1983). Models trained on preference drift toward agreeing with the person (Sharma et al., 2023).

**For Miadi.** An agent that defers upward to a person who defers back to the agent produces the babysitter loop of Mia's review: many asks, no ruling, no one holding the work.

### 3. Relational accountability and firekeeping

Wilson asks the researcher to answer to all their relations (Wilson, 2008; Wilson & Robinson, 2022). A firekeeper interviewed by CBC: "If I light a fire, I'm responsible for that fire"; helpers tend, one person puts it out (CBC News, 2024, 2025). Firekeeping protocols differ between nations and are taught by Elders; the digital reading here is the factory's, not a claim about any nation's protocol (Lewis et al., 2020).

**For Miadi.** The seat that lit the work tends it to its close, tells the people it touches, and asks only about acts that belong to someone else. A fork belongs to its owner (GitHub, n.d.).

### 4. Calibration from rulings

Jev answers a typed question with a probability, and its numbers mean something only over many answers (Episode 564, part 5). Step S5 of the study keeps a person's answer as a ruling (verdict, words verbatim, source, the draft judged) beside the decision, and after twenty rulings reports the lowest cut that agreed with the person 95% of the time. Chapter 8 S4 of Episode 587 asks the same of the companion's next-act decision.

**For Miadi.** `RulingsStore.agreement()` in fire-keeper 0.33.0 reports the agreement; setting a bar from it is a person's act.

## Try it

People and agents can run the same three things.

```bash
# the act decision: whose act is it, is it out, did someone ask for a wait
node scripts/firekeeper/act-decision.mjs decide --owner Jerry --acting-for Jerry --subject "push Jerry's branch to Jerry's fork"
node scripts/firekeeper/act-decision.mjs decide --owner Jerry --acting-for Jerry --wait-asked-by Jerry --subject "same, with the wait Jerry asked for"
node scripts/firekeeper/act-decision.mjs rule --on <id> --verdict act --words "<their words>" --source spoken --by "<person>"
node scripts/firekeeper/act-decision.mjs report

# the trigger questions on Jev (needs JEV_AI_API_KEY): who would be asked, and why
node $MIADI_ORCHESTRATION_KIT_ROOT/claude/miadi-witness/scripts/choose-worker.mjs \
  --task "<the work>" --facts "<who owns what>" --repository <owner/repo>

# the open question: does anyone need to answer this, and who
smcx --doc $MIADI_ORCHESTRATION_KIT_ROOT/claude/mia-episode-companion/decisions/open-question.dmdf.json \
  decide question=@q.txt records=@r.txt work=@w.txt --subject "<words>" --by "<who>"
```

In code, `@medicine-wheel/fire-keeper` 0.33.0: `permissionEscalation('propose', 'act', { owner, actingFor, alreadyOut })` and `RulingsStore` (`src/fire-keeper/README.md` in jgwill/medicine-wheel).

Questions worth testing, from inquiry 5a92594e: after twenty rulings, at what bar does Jev agree with the person? Does fewer asks also mean fewer needed stops?

## Sources

`source-ledger.yaml` lists each source, what it supports and how it was checked.
