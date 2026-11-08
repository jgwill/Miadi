# What I expect the review to say (written before reading it, 2026-10-28)

Ref: jgwill/Miadi#867. Change: the Miadi Factory is a person on the wheel
(`node:agent:1793203576790:qed8et`, `MIADI_FACTORY_PERSON`) and holds every episode Root
Circle; the person or author sits beside it as a facilitator; an older Root Circle is handed
to it on the next call to the door.

Expected findings, most likely first:

1. The hand-over is not atomic: seats change before the node patch, so a failed patch leaves
   two facilitator seats and the old `facilitator_id`.
2. `seat()` removes every edge between the person and the circle (`DELETE /api/edges?from&to`),
   not only the membership edge.
3. When the wheel does not answer `MIADI_FACTORY_PERSON`, `factoryPerson()` returns null and the
   circle opens held by the author: ownership depends on a transient read.
4. Handing over inside a POST a person makes is a mutation the caller did not ask for.
5. `MIADI_FACTORY_PERSON` is trusted without checking the seat is an agent.
6. `seated` reports the Factory while the ceremony's participants leave it out.

What I do not expect it to find: a permission a seated author loses (every door accepts a
facilitator seat), or a test gap in the open path.
