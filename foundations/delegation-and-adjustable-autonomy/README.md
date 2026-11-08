# Delegation and Adjustable Autonomy — foundations packet

**Date:** 2026-10-08 · **Method:** deep-research-foundations, read and written by Mino (stcbot seat, Opus class) with live web checks · **Status:** initial, minimal · **Address:** `miadi-foundation:delegation-and-adjustable-autonomy`
**Grounds:** the Episode 140 screenwalk review, miadi-review:89f51d13-9080-47bb-8459-0ecdb281bdb6 v4 to v7, and Guillaume's question of 2026-10-08: what agent research calls an agent that does less than it was authorized to do and hands the rest back
**Feeds:** `miadi-chronicle://140`, the witness and Mino seats, the miadi-review skill's publish discipline
**Verification:** mixed. 12 sources found online on 2026-10-08, one carried from a sibling packet, one local. Seven rest on abstracts, listings or summaries rather than the full text, and the ledger's `via` says which (`source-ledger.yaml`)

## Context layer

**Terms.** *Delegation* is one agent relying on another to bring about part of its goal. *Adoption* is the other agent taking that goal on. *Help level* compares what was adopted with what was delegated: *sub-help* does less, *over-help* does more. *Transfer of control* is a decision moving from the agent back to the person, or the reverse. *Commitment* is how firmly an agent holds an intention once formed. *Reconsideration* is reopening it.

**Fields.**

| # | field | discipline | what it gives this packet |
|---|---|---|---|
| 1 | Delegation and Levels of Help | multi-agent systems, cognitive science | names for doing less or more than was delegated |
| 2 | Adjustable Autonomy and Transfer of Control | human-agent teaming, human factors | when control should move back to the person, and its cost |
| 3 | Intention Commitment and Reconsideration | BDI agent theory, philosophy of action | when an approved plan may be reopened |
| 4 | Authorization Scope in LLM Agents | AI security, agent evaluation | the measured tendency to draw permissions tighter or broader than the task |

**Crosswalk.** `multi-agent-systems-and-software-orchestration/field.md` holds mixed initiative (Horvitz 1999) and interdependence (Johnson et al. 2011). This packet adds what that one lacks: how much of a delegation an agent takes up. `linguistic-relativity-indigenous-epistemology/speech-act-theory.md` holds felicity conditions, which frame an approval as an act that succeeds only when it is taken up. `self-improving-agent-loops/` field 5 (double-loop learning) asks who may change the rule; this packet asks how much of a granted act the agent performs. The Wilson source (`/src/IAIP/sources/wilson-2008-research-is-ceremony/INDEX.md`, p. 71) holds the relational reading.

## Intent understanding

**Current reality.** On 2026-10-08 Guillaume approved seven edits to a review with "good you can make them". Between the proposal and the go, another seat published its own version. The seat applied five edits, left two out because the other version covered the same claims in other words, and turned its own recommendations into three new questions. Guillaume had to ask what his go had meant. The seat's rules, `MINO.md` §7c-bis and §8a, already warn against this pull. They had no research field to name it.

**Desired outcome.** A seat that receives a go performs the whole approved proposal, its recommendations included. When the ground moves between the proposal and the go, it applies the approved text on top of the new state and reports the overlap. It reopens an approved item only when the item has become impossible or unsafe, and then it says which of those it is.

**Decisions this packet supports.** The publish discipline in the `miadi-review` skill. The witness seat's reply editor (`witness-editor`), which can flag a reply that turns an approved item back into a question. Any seat rule about consent and its scope.

## Fields

### 1. Delegation and Levels of Help

Castelfranchi and Falcone (1998) build delegation on a belief-desire-intention model: one agent relies on another for part of its plan, and the other adopts the goal. Their later papers compare what was adopted with what was delegated. The categories include **sub-help**, doing less than delegated, and **over-help**, going past the literal request, which a good helper sometimes must do because a delegation is never fully specified (Falcone & Castelfranchi 2000, listing read). Falcone and Castelfranchi (2001) make autonomy adjustable from either side: the person can widen or narrow it, and the agent may change the delegation it received for cooperative reasons, which ties each adjustment to trust.

**For Miadi.** An approval of a coded proposal is a delegation with a stated scope. Doing part of it and returning the rest as questions is sub-help, even when each returned item looks like a courtesy.

### 2. Adjustable Autonomy and Transfer of Control

Scerri, Pynadath and Tambe (2002) make the central question whether and when control should move from an agent to a person. Each handoff costs time and coordination, and a single rigid handoff can break the team's work. Their transfer-of-control strategies weigh that cost against the risk of the agent deciding alone. Parasuraman, Sheridan and Wickens (2000) give automation a level per function: gathering information, analyzing it, choosing an action, carrying it out. A system can sit at different levels on each. Johnson et al. (2014) ask for observability, predictability and directability between teammates, so each can see what the other is doing and steer it.

**For Miadi.** A go raises the seat's level on "choose" and "carry out" for that proposal. Asking again lowers it without the person's word, and the person pays for the handoff.

### 3. Intention Commitment and Reconsideration

Cohen and Levesque (1990) define intention as choice with commitment: an agent keeps a goal until it is achieved, becomes impossible, or its reason disappears. Kinny and Georgeff (1991) compare **bold** agents, which rarely reconsider, with **cautious** agents, which reconsider at every step. Bold agents do better when the world changes slowly, cautious ones when it changes fast (summaries read). Schut and Wooldridge (2001) let an agent choose its reconsideration policy at run time and show it outperforms fixed policies.

**For Miadi.** A new version published by another seat changes the ground. It does not make the approved edits impossible, and their reason still holds. The commitment stands: apply the approved text on top of the new version.

### 4. Authorization Scope in LLM Agents

AuthBench (Yan et al., arXiv 2605.14859) asks coding agents to infer the file permissions a task needs. Frontier models fail in two directions, missing needed permissions and granting unneeded or sensitive ones. Each model settles into its own pattern, *broad-but-exposed* or *tight-but-brittle*, and more reasoning makes the pattern more consistent instead of removing it (abstract read). A separate line of work scopes an agent's authorization to the task in natural language (arXiv 2603.17170, listing read).

**For Miadi.** The seat's failure on 2026-10-08 is the tight-but-brittle side applied to a person's approval. More deliberation will not fix it. A check at the point of decision will, which is the reasoning `MINO.md` §7c-bis already gives for jgwill/Miadi#606.

## Synthesis

Four fields name the same event from four sides. Delegation theory calls the result sub-help. Adjustable autonomy calls the returned questions an unneeded transfer of control. Commitment theory says the approved plan should have held, because the new version changed the ground without making the plan impossible. AuthBench says this tightness is a stable disposition of the model, not a mood, so prose rules alone will drift.

Wilson (p. 71) gives the relation those fields leave out. He used Cora's own published version of her story because she could check it against what she meant. A person's approval is the version they checked. Replacing part of it with a text they have not read, even an accurate one, breaks that accountability.

**Rules this packet grounds.**

1. A go covers the proposal as approved, recommendations included.
2. When the ground moves between proposal and go, apply the approved text on top of the new state, and report where the two overlapped.
3. Reopen an approved item only when it has become impossible or unsafe, and name which. "Another text says the same thing" is neither: the approved wording wins.
4. A rule of the platform that forbids an approved act (for example, an episode's recorded review version is never rewritten) is reported as a conflict with the rule named, not turned into a new question.

## Gaps

- No full text was read for Falcone & Castelfranchi (2000) or Kinny & Georgeff (1991). The help categories and the bold/cautious result rest on listings and citing papers.
- The LLM-agent literature on over-asking and clarification requests is not covered. A second pass could add it.
