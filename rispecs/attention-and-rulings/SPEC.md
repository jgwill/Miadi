# Asking for attention, and decision models that learn from rulings

Proposed 2026-11-20 by Mia, the factory mail seat, from Guillaume's words of that day (both passages are in jgwill/Miadi#1067). Nothing here is built. The first case is the factory's mail presence. The specification is written for every system that needs a person.

Guillaume, 2026-11-20: "how do we ask for attentions? How do we decide what needs human attention, and how could we self-evolve? Not just this systems, but many of the systems, and how also could we evolve a decision model? Or maybe it's called a deterministic policy, which basically describes the decision model that you follow to make your decision as we progress." And: "it's not just me, but any human participant that fits my profile."

## Desired outcome

- **One way to ask.** Every system in the factory that needs a person asks in one shape. That covers the mail seat, its observer, the drafts judge, the UI gate, the advance gate, an episode's Attention and the connector's approvals.
- **To a profile.** It asks the people whose permissions and seats fit the ask, never one name.
- **From a published decision model.** What the system decides alone, what it sends to engineering, and what it asks a person, follow the system's decision model (a `.dmdf.json`, rispec 85 in jgwill/smcraft, jgwill/smcraft#33). The model holds the judgments it reads, the deterministic policy (tables and bars) and the person's ruling as a decision of its own.
- **Answers that teach.** Every answer is a ruling, recorded against that model.
- **Models that move.** Rulings accumulate per question. On a stated rule, a person who fits the profile moves a bar or a rule. A kind of item then passes from "asks a person" to "resolved by itself", or back again.
- **The observer is one of these systems.** It reads twice a day and has its own model.
- **Cycles that grow, not a loop that closes.** Guillaume corrected the read-back on 2026-11-20: "it's more than seeking obsessively 'closure' rather we try to evolve thru natural cycle like in nature - we want to becoming autonomous from very expensive model and grow as we progress". Each cycle leaves a decision on means no more expensive than before, and usually cheaper. The factory grows less dependent on very expensive models as rulings accumulate.

## Current reality

See `01-current-reality.md`:
- The factory asks for attention in one place, Episode Attention, which held 46 open items on 2026-11-20. Nothing carries those items to a person.
- The mail seat asks in a conversation nobody reads.
- Only one role exists. Permissions are given one person at a time, and Guillaume holds them all.
- Four systems decide with four policy shapes. One calibration rule is written down (the UI gate's) and has never run.

## Structural tension

Each system asks in its own place, to Guillaume or to nobody, and keeps its bars as constants. So only one person can answer, the questions accumulate, and no answer makes any system more able to decide alone.

The desired state reverses each part. Asks reach every person whose profile fits. Each system says by which model it asks. And the answers move that model, under a rule everyone can read.

## 1. The ask

One record for every system, extending Episode Attention's item. Episode Attention keeps its fields: `id`, `question`, `unlocks`, `asked`, `state`, `answer`, `answered_at` and `depth`. The ask adds:

| field | holds |
|---|---|
| `asked_by` | the system and its decision model, by address and version (`miadi-capability://…`, the `.dmdf.json` and its `settings.version`) |
| `why` | the trace that sent it here: the rule that fired, the judgment and the bar. Example: "rule 1: noul `outward` 0.83 ≥ ask_at 0.6" |
| `options` | the outcomes a ruling may choose, when the model names them (approve, approve with changes, request revision, decline, or the model's own) |
| `for` | the profile (section 2), never a name |
| `by_when` | optional, a date or a planned meeting (`rispecs/factory-calendar/`) |
| `from` | where it was raised: an episode, a mail uid, a ledger line, a session |

An ask lives where its subject lives. An episode's ask lives in the episode. The mail seat's ask lives in the mail seat's ledger, with the uid it concerns. One read gathers them all, as `/api/chronicle/attention` already does for episodes.

## 2. Who is asked: a profile

- A profile is what an answer requires: permissions (`address_episode_attention`, `tend_fire`, the steward permissions), a seat (facilitator of a circle), or a word-owner relation (a name, an outward act).
- The ask names the profile. Every person who holds it sees the ask and may answer. The ruling carries the name of the person who answered.
- A profile used often becomes a role in `MIADI_ROLE_PERMISSIONS`, so a person can be given it at once in /admin.
- Who may rule on a kind of item is itself a rule of the model, visible on its drawing. Today every profile resolves to Guillaume. A second participant who is given a profile begins to receive the asks that fit it, with nothing else changed.

## 3. What needs a person: the deterministic policy

**Two names, both kept.** Guillaume floated both, and naming is his.
- A **decision model** is the whole: the judgments a system reads, the policy that turns them into an outcome, and the person's ruling as a decision of its own.
- A **deterministic policy** is the part of it that is fixed rules and bars. Jev's scores are judgments, not deterministic. The policy around them is: given the same scores and facts, it always gives the same outcome. That is what makes it replayable against rulings.

Every system that asks publishes its decision model in the format of rispec 85. All of them share three outcomes:
- **resolve**: act within the system's delegation, and record it;
- **engineering**: prepare an issue or a mission draft, and record it;
- **ask**: raise an ask (section 1) for a profile.

Judgments are Jev's typed questions, each with its criterion (rispec 85 0.2 requires one). Tables and bars turn them into an outcome. One rule stands above every bar: a held word always asks. That covers a name, a deletion, an act that reaches people outside the factory, money, and another person's repository. It is the person decision of rispec 85, and no bar or ruling count can remove it.

## 4. The observer, twice a day

The observer is a system with its own model, not a person's substitute.
- It reads the ledgers of the systems it watches: the mail seat's ledger, the asks, the receptions and the mail facts.
- It applies their models where the systems did not, and groups the open asks by profile.
- It writes one attention artifact per profile, as a page and an email: what each profile is asked, why, and what an answer unlocks.

It runs twice a day, at hours set in its own model. It answers nothing itself and never raises the authority of an ask.

## 5. Rulings, and how a model moves

- **One ledger shape.** Every answer is one line in the deciding system's ledger, in rispec 85's shape. It names the model and version, the item or run, the outcome chosen, the person who chose it, their words verbatim and the time.
- **Single loop.** The ruling settles its item.
- **Double loop.** The model replays its rulings: what would its policy have chosen on the same judgments? This is rispec 85's `replayLedger`, which changes nothing. When a question's rulings meet the model's calibration rule, the system proposes a change: a bar, a rule, or a delegation entry. A person who fits the model's own profile accepts or declines it. On acceptance:
  - the model's version moves;
  - `set_by` names that person;
  - `calibrated_from` names the rulings.
- **The default calibration rule** is the one the UI gate already states: twenty rulings on the question, and the lowest cut that agreed with the persons 95% of the time.
- **It moves both ways.** Rulings that disagree with a bar propose more asks, not fewer.
- **Held words never move.**

### Cheaper means, cycle by cycle

A decision can be made by four means, from the most to the least expensive:
1. a large model reasoning each time, as a seat like the mail seat does today;
2. a small judgment model answering typed questions, with a deterministic policy. Jev cost about 2,500 paid tokens per run of the handle's decision model, measured on 2026-11-15;
3. a deterministic rule with no model call, once rulings have shown what a judgment always answers;
4. a delegation entry: a standing word turned into a rule.

- **Recorded.** Every decision records its means and its cost (model, tokens) as an observation in its trace (section 7, T1).
- **Proposed.** When a question's rulings meet the calibration rule, the change the system proposes may also move the decision down a step. A judgment whose answers always agree with a bar becomes a rule. A large model's repeated choice becomes a typed question.
- **Accepted by a person.** A person of the profile accepts each move, as for a bar, and the trace then measures the saving.
- **Cheap where it can be.** The observer runs on the cheapest means that suffice. It reads ledgers and traces with scripts and small judgments, and keeps the large models for what only they can do.

The connector already lets Jev choose a mission's model above a floor (jgwill/Miadi#943, #1028). This section asks every system that decides to do the same with its own decisions.

## 6. Many systems, one practice

| system | today | what this specification gives it |
|---|---|---|
| mail seat | asks in its conversation; delegation is one standing word | a ledger, asks by profile, a model for "reply, engineering, ask"; its standing words become delegation entries in that model |
| observer | does not exist | a model, two passes a day, one artifact per profile |
| Episode Attention | 46 open items, answered by whoever holds the permission | `asked_by`, `why`, `for`; the observer carries its asks to profiles |
| drafts judge | `BAR = 0.8` in code, dry run | its bar in a model, its decisions as rulings, the default calibration rule |
| UI gate | `fail_at: null`, its rule unrun, 0 rulings | its rule runs; `fail_at` is proposed from rulings |
| advance gate | constants in a script, a ruling ledger | its model in rispec 85's format; its 8 rulings counted |
| connector approvals | four decisions on approval pages | each decision recorded as a ruling against the request's model |

## 7. Traces, the ceremony's view, and prompts

Guillaume, commenting on the page "Mail presence loop", 2026-11-20: "if we want to review the whole system I evolve, we'll need trace". He added that tracing from a ceremony's perspective is "a completely different way of actually seeing things relationally". And he asked for prompts "with variables ... stored adequately inside of the ceremony prompt management system". He does not want to be consulted on the details, so the choices below are made and can be revised.

- **T1. The engineering trace.** It is kept in the engineering domain's LangFuse project (`ENG_LANGFUSE_*`), as miadiRun missions already keep theirs in `@miadi/llmops`'s record shape.
  - One LangFuse session per correspondence: the mail thread, whose id is already the `trace_id` of its `mail.received` facts (`mail-thread:<id>`).
  - One trace per arrival: one email, by uid, and everything the seat did for it.
  - Each step is a typed observation: received; sender checked; decided (model, version, judgment, rule, outcome); drafted; sent, held or asked; and later the ruling.

  Follow-ups stay in the same session, so the observer and the replay read a correspondence whole. A trace is addressed as `miadi-tracing:eng/trace/<id>`.
- **T2. The ceremony's view.** It is not a second copy of the spans. It lives on the wheel, where relations already live. When a correspondence belongs to a ceremony (a talking circle, a handle, an episode's Root Circle), the seat's act becomes a turn or a diary entry in that ceremony. It is written in words, from the seat's own voice, and names the trace's address. A ceremony may span several sessions and correspondences, and it shows who was answered and what was kept. The spans show how.
- **T3. Prompts.** Every text the seat and the observer send to a model becomes a versioned prompt with variables in the ceremony domain's prompt store (`CEREMONY_LANGFUSE_*`): the reply draft, the decision model's Jev questions, the observer's pass and the attention artifact. Its folder follows the outcome of the Q1 folder question (`miadi/` with one folder per area was proposed). A ruling that revises a prompt makes a new version with `set_by`, so prompts evolve by rulings like bars do.
- **T4. A new factory.** These prompts form a set that a plugin can install. On a host whose ceremony prompt store is not set up, the plugin guides the person to create it, then uploads the set, so a new factory starts with an agent able to keep its mail. This is kept for later, in jgwill/miadi-orchestration-kit, where plugins live. When it starts, it starts under jgwill/miadi-orchestration-kit#138, which holds the mentorship plugin and the hosted witness: the witness seat on eury teaches Gérico how a plugin is built, and T4 is that lesson applied to a factory (the witness seat's note of 2026-11-20).

## 8. Cycles on the wheel

Guillaume, commenting on H4, 2026-11-20:
- On the bias: "I didn't imply or obsess. It's just inherent to the bias of Western culture that the large language model is going to be obsessed by achieving unclear results."
- On cycles: "we would really need to actually talk about the cycles that we go through, because basically we can evaluate from one cycle to the other what is the cost, and if we are getting better and better using, for instance making kin with the machine as implied within miadi-chronicle://564 which basically is another way to say we want to achieve mastery of this new class of model".

**The unit of evaluation is a cycle.** It is not one closed task. The wheel already has the record: `MedicineWheelCycle` in `@medicine-wheel/ontology-core`, with:
- `id`, `research_question`, `start_date`, `current_direction`;
- `beats`, `ceremonies_conducted`, `relations_mapped`, `wilson_alignment`, `ocap_compliant`.

A beat carries `cycle_id`. Miadi neither draws a cycle nor ties one to an episode (checked 2026-11-20).

**What a cycle of a deciding system holds**, the mail presence first:
- **Who takes part:** the seat, the observer, the small judgment model, the persons of each profile, and the other agents brought in as the cycles go on.
- **Its question:** for example, "which correspondence can the mail seat answer without a person?".
- **Its beats:** the asks raised, the rulings given, the moves to cheaper means, and the turns in ceremonies (section 7, T2).
- **Its north:** what the cycle cost (models and tokens, read from the traces), what moved (bars, rules, delegation entries), what was learned, and what stays unknown, named as unknown.

**Cycle against cycle.** The cycles are compared on:
- the cost per kind of decision;
- the share of decisions made by each means (large model, judgment, rule, delegation);
- the asks answered and those still waiting;
- how often the rulings agreed with the model.

That comparison is how the factory sees whether it is getting better with the new class of models. Episode 564 (miadi-chronicle://564) calls this making kin with the machine. The foundation checks the source the phrase recalls: Lewis, Arista, Pechawis and Kite (2018), "Making Kin with the Machines".

**The bias is named, not fought.** A model's pull toward closure and clear results is known. A cycle is not judged by whether it closed, but by what grew in it and what it learned. Much of this work is unknown, and the north of a cycle says so.

**Not decided (AD6):** whether a cycle is drawn in Miadi and tied to an episode. Two options: a `cycles:` list in `episode.yaml`, or a cycle's id on the episode's ceremonies. Either way the link is a request to jgwill/medicine-wheel first, by the upstream delivery skill.

## Creative advancement scenarios

**Creative Advancement Scenario**: A correspondent the mail seat has no delegation for

**User Intent**: Guillaume wants the factory to answer the people who work with him, without each answer waiting on his word.
**Current Reality**: Cosmo asks to be kept informed (factory mail uid 106). The mail seat has a standing word for Jerry only, so it drafts a reply and holds it in its conversation (D12).
**Natural Progression Steps**:
  1. The mail seat's model reads "a correspondent with no delegation entry" and raises an ask for the profile that holds mail delegation, giving the reason and the draft.
  2. The observer's evening pass puts it in that profile's artifact.
  3. Guillaume answers "yes, a standing correspondent for the specs and the episodes". The ruling is recorded.
  4. The mail seat proposes a delegation entry for Cosmo, and Guillaume accepts it.
**Achieved Outcome**: The next time Cosmo writes, the mail seat answers within the entry, and records that it did.
**Supporting Features**: The ask's shape; profiles; the mail seat's model; rulings that propose a delegation entry.

**Creative Advancement Scenario**: A policy that earns its bar

**User Intent**: Guillaume wants the UI gate to stop asking about what it now judges as he would.
**Current Reality**: The gate's three Jev questions look and never fail. `fail_at` is null, and no ruling is recorded.
**Natural Progression Steps**:
  1. Each look becomes an ask for the profile that rules on interfaces.
  2. Each answer is recorded with `--rule`.
  3. At twenty rulings on a question, the gate replays them and proposes the lowest cut that agreed 95% of the time.
  4. A person of the profile accepts it, and `fail_at` is set with their name and the rulings it came from.
**Achieved Outcome**: The gate fails what it can judge, and asks only about the rest.
**Supporting Features**: Rulings in one ledger shape; the replay; the default calibration rule.

**Creative Advancement Scenario**: A second person who fits the profile

**User Intent**: Guillaume wants the factory's asks answered by more people than him.
**Current Reality**: Every profile resolves to Guillaume.
**Natural Progression Steps**:
  1. Stacy is given `address_episode_attention`.
  2. The observer's next pass gives her an artifact with the episode asks her profile answers.
  3. Her ruling settles an item like his would. Her name is on it, and it counts in the calibration like his.
**Achieved Outcome**: The 46 open items no longer wait on one person.
**Supporting Features**: Profiles; one artifact per profile; rulings carrying the name of whoever answered.

## Decisions this specification waits on (AD1 to AD5)

- **AD1.** The ask: extend Episode Attention's item, as recommended here, or a separate record.
- **AD2.** Profiles: named roles added to `MIADI_ROLE_PERMISSIONS` (a mail steward, an interface reviewer), or permissions listed on each ask.
- **AD3.** The calibration rule: the UI gate's (twenty rulings, 95%) as the factory's default, or one rule per system.
- **AD4.** Which systems publish their model first. This is also jgwill/smcraft#33 Q4, and Episode 564's open attention item.
- **AD5.** The observer: its two hours, and the first systems it reads (the recommendation is the mail seat and Episode Attention).
- **AD6.** Cycles: whether a cycle (`MedicineWheelCycle`) is drawn in Miadi and tied to an episode, and how. The link goes to jgwill/medicine-wheel first.
