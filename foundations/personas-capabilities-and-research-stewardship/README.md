# personas-capabilities-and-research-stewardship

Grounds two designs that turn on one separation: the factory's persona layer, which replaces
`data/personas.json`, `capabilities.json` and `modes.json`, and the stewardship of the research
method `deep-research-foundations` itself, whose contract named three bots as stewards. Both separate
who acts (a persona), what it can be given to do (a capability), what it answers for (a
responsibility) and the record that joins them for one piece of work (an assignment).

| | |
|---|---|
| address | `miadi-foundation:personas-capabilities-and-research-stewardship` |
| date | 2026-11-22 |
| method | `deep-research-foundations`: six lanes (five external, one local), gap check and synthesis by the lead seat |
| verification | mixed: 93 external sources, 82 verified (partial and abstract-only reads marked), 7 local records; three claims spot-checked by the lead seat (`source-ledger.yaml`) |
| grounds | `data/personas.json`, `data/capabilities.json`, `data/modes.json`, `data/GlyphMap.json` and their readers (`lanes/L5-local-factory-context.md`); `skills/deep-research-foundations` |
| held by | Episode 574 (miadi-chronicle://574), relation `draws-its-methodology-from`: threads PT3 (methodology) and PT2 (preliminary research) of Guillaume's MFA proposal |
| explored in | `miadi-chronicle/_staging_for_new_episodes/personas-capabilities-and-research-stewardship-261122/` |
| tracking | jgwill/miadi-orchestration-kit#167 (the method's revision), jgwill/Miadi#679 (the old endpoints that read `data/`) |
| accountable | the lead seat in tmux `t6-quick-edit-skill-deep-research-foundations`, answering to Guillaume |

## Verdict

Responsibility belongs on an assignment for one packet, not inside a persona: CRediT, RACI and PROV
all put it there, and no persona specification models it. A persona's voice does not make it do the
work. Coverage comes from independent lanes, a gap-finding function and checklists with named
outputs. The method's stewardship section is therefore rewritten as nine responsibilities, each
held by a persona type with the capabilities it needs and the phases where it acts (SR1 to SR9 in
`synthesis.md`).

The factory's three data files are mostly unread and internally inconsistent: the voice pages use
12 hard-coded personas elsewhere, and 28 of the 39 capability names the modes list match no
capability id. The
redesign is a persona, capability and assignment model across data, packages, routes and
interfaces, not an edit of three JSON files.

## Read in this order

1. `synthesis.md`: findings F1 to F12, stewardship responsibilities SR1 to SR9, decisions D1 to D8,
   cautions.
2. `intent-understanding.md`: why the packet exists, in Guillaume's words, and for whom.
3. `context-layer.md`: terms, fields, provenance, placement.
4. `lanes/`: the six field files, each with its own sources.
5. `source-ledger.yaml`.

## What this packet is not

- Not a decision. D1 to D8 are proposals.
- Not a schema. The persona, capability and assignment records are described, not specified.
- Not an account of Indigenous knowledge. Wilson (2008) is cited from Guillaume's study with page
  numbers; CARE and OCAP are reported as text, and how they apply is for the people who hold them.
- Older packets that name Kherix, MiaClaw and AvaClaw as stewards are left as written.
