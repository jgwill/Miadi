# Birth and the threshold

> Part of `SPEC.md`. Rules G1 to G5.

## Desired outcome

A session has one birthplace, written when it starts. It reaches any other ceremony across a threshold, whole or as a new session, and the people of each ceremony see only what belongs there.

## Birth

B stands for birth.

- **B1.** A session is born in exactly one ceremony (G1). The launch writes the session's first participation, with the origin mark "born here".
- **B2.** When the launch names a ceremony, the session is born there.
- **B3.** When the launch names no ceremony and no episode, the session is born in the hearth of the person it belongs to (G2).
- **B4.** When the launch names an episode and no ceremony, the birthplace is not decided. jgwill/Miadi#1185 specifies two scenarios. Until one is retained, B3 applies.
- **B5.** A resume, a compaction or a restore after a reboot continues a session. It is not a birth.
- **B6.** The birth ceremony is written on the binding line, beside the team and the episode (step A5 of jgwill/Miadi#1124).

## What a ceremony's type says

- **B7.** A ceremony type says whether witnesses are restricted in its ceremonies. It is one of its rules of witness and sharing. "Ceremony type" here is the type of the mails (create, build, going within), not the `type` field of the wheel (Q18 in `STATUS.md`).
- **B8.** Named so far: the hearth and "going within" restrict witnesses, and "build" and "create" are open (G3). The fourth type is not named yet.

## Two ways to join

| the session was born | it joins another ceremony | the origin mark |
|---|---|---|
| where witnesses are restricted | always as a threshold branch | stays on the session born there. The branch has its own |
| in an open ceremony | whole, with a second participation, unless the person accepts a branch the agent proposes | distinguishes the first participation from the following ones |

## The threshold, step by step

T stands for threshold. The same steps hold for a person on a page and for an agent through a tool.

- **T1.** The person asks that a session join a ceremony. An agent can ask through a tool. Starting a new session still waits on a person's decision (RS3 of jgwill/Miadi#1124).
- **T2.** The agent at the root reads the norms of the ceremony of origin and of the ceremony joined (G4).
- **T3.** It applies the default of birth (table above). When something in the session does not belong in the ceremony joined, it proposes a threshold branch even where the session could enter whole. The person decides.
- **T4, entering whole.** A second participation is written for the same session, with its description, its scope and its encounter instruction. The people seated in the ceremony joined witness the session from then on.
- **T5, branching.** The person lays an intention. A new session is started from that intention alone, the way a mission launch starts a session from one written prompt. Its participation in the ceremony joined carries "born here", the description, the encounter instruction and a link to its parent. The parent stays where it was born.
- **T6.** The encounter instruction is written by the agent at the root, with the person, from the laid intention (`02-agent-at-the-root.spec.md`).
- **T7.** The crossing is recorded: which session, from which ceremony, toward which, whole or branch, who proposed, who decided, when. It records none of the session's words.

## What a threshold branch is not

- It is never made with the kit's fork. A `/btw` fork carries the whole conversation, and `ask` carries the parent's history. A branch built on either would carry what the threshold keeps back.
- Its parent link is an identifier. It opens the parent only for a person who already holds a capability toward it (jgwill/Miadi#1164, jgwill/Miadi#1171).

## Open

- Q3 of jgwill/Miadi#1184: what a branch holds at birth besides the laid intention. Until it is answered, nothing.
- Q4 of jgwill/Miadi#1184, specified in jgwill/Miadi#1185.
