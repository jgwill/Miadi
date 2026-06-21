# Field — Treaty / Diplomatic Protocol & Relational Governance

**Discipline:** Treaty studies / diplomatic history / relational governance
**Primary anchors:** Haudenosaunee Confederacy, Onondaga Nation, and Ganondagan public teachings on
Kaswentha, the Hiawatha Belt, the Covenant Chain, and the Dish with One Spoon.
**Engine surface it grounds:** `CommitmentLog`, belt `category`, `generalReadings`.

## Canonical concepts

- **A belt *is* the agreement.** Wampum belts recorded treaties, laws, and prophecies and were
  presented at councils; the belt is the instrument of record, "read" aloud by a keeper to recite its
  terms. North America's earliest treaty agreements were recorded in wampum, not parchment.
- **White and purple carry weight.** White wampum signifies peace and friendship; purple ("the eye")
  signals gravity — political seriousness, mourning, or the weight of an obligation. Color is semantic.
- **Maintenance is built into the agreement.** The **Covenant Chain** is silver precisely because silver
  tarnishes: the treaty *expects* decay and writes in its own repair — periodic councils to "polish the
  chain" with clean words and council fire. A treaty here is a *process*, not a signed-and-filed event.
- **Non-interference as structure.** **Kaswentha (Two Row)** encodes two vessels — Haudenosaunee canoe,
  European ship — traveling parallel on one river of peace/friendship/respect, neither steering the
  other. Sovereignty is spatial and relational: side-by-side, never hierarchical.
- **Common-pool stewardship.** **Dish with One Spoon**: shared territory is one dish; one spoon (no
  knife) means take only what you need, leave enough for others, keep the dish clean, resolve disputes
  without violence. An ecological-governance protocol encoded as a belt.
- **Federated unity.** The **Hiawatha Belt** maps five nations on a path of peace with a central Tree of
  Peace at Onondaga — a visual constitution (the Great Law / Gayanashagowa) predating Western federal
  constitutions, with the path left open so others may join.

## Key findings for our work

1. The engine's `CommitmentLog.status` values — **Active Protocol / Renewed Bond / Under Review** — are
   a faithful software encoding of *living-treaty maintenance*. "Renewed Bond" is "polishing the chain";
   "Under Review" is a tarnished link awaiting council.
2. The belt `category` field (`Treaty / Peace / Alliance / Memory / Unity`) is a **relational stance**,
   not a genre tag. It is the wampum answer to NCP's binary `dynamics`: relationship type replaces
   conflict polarity as the organizing axis.
3. Treaty belts give us a **harmony-as-engine** narrative model — the structural reply to "conflict as
   the central engine of narrative." The drama is in *making, holding, and renewing relation*, which is
   directly useful to the repo's consent-gate / MMOT / ceremony tooling.

## Cautions

- These are **specific nations' specific records**, not generic "Native wisdom." Attribute precisely
  (Haudenosaunee, Anishinaabe + Great Lakes nations for Dish with One Spoon) and cite community sources.
- Treaty meanings remain **contested and sovereign**; the Two Row's "non-interference" is an active legal
  and political claim, not a settled historical artifact. Render readings as cited positions, plural.

## Engineering implications

- Model `CommitmentLog` as renewable state with an explicit maintenance event ("polish the chain"),
  wired to the repo's existing consent-gate / MMOT mechanisms rather than a new ledger.
- Make belt `category` drive the relational-stance vocabulary of the perspective layer (a Treaty belt
  foregrounds HOST/GUEST tension; a Memory belt foregrounds ELDER).
- Support "the path left open" — belts (and agreements) that are explicitly extensible to new parties.

## Provenance notes

Belt meanings reproduced here are drawn from the Haudenosaunee Confederacy, Onondaga Nation, and
Ganondagan public education pages and corroborated by CBC reporting on wampum treaty records, and they
match the descriptions seeded in the engine's `WampumPresets`. Treated as cited community/public
teachings, not our authored claims.

## Sources

- Haudenosaunee Confederacy — *Wampum*: https://www.haudenosauneeconfederacy.com/wampum/
- Onondaga Nation — *Wampum*: https://www.onondaganation.org/culture/wampum/
- Ganondagan — *Wampum*: https://www.ganondagan.org/wampum
- CBC — *North America's 1st treaty agreements were recorded in wampum belts*:
  https://www.cbc.ca/news/indigenous/one-bowl-two-row-silver-covenant-chain-treaties-1.7218610
- *Wampum Belts — Our Stories* (eCampusOntario Pressbooks):
  https://ecampusontario.pressbooks.pub/indigstudies/chapter/wampum-belts/
</content>
