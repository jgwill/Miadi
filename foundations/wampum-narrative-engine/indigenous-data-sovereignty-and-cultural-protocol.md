# Field — Indigenous Data Sovereignty & Cultural Protocol

**Discipline:** Indigenous data governance / digital heritage ethics
**Primary anchors:** CARE Principles (GIDA / CODATA, 2020); OCAP® (First Nations Information Governance
Centre); wampum.codes (Amelia Winger-Bearskin, MIT CoCreation Studio / Mozilla).
**Engine surface it grounds:** the **L4 consent/protocol layer** across all reads; custodianship
metadata on Belt and Reading objects.

## Why this field is load-bearing, not a disclaimer

The other three fields describe *what* the engine does. This one establishes *under whose authority* it
may do it at all. Wampum belts are held in custodianship — the Onondaga Nation are Keepers of the
Central Fire, trusted with the wampum records. Software that models belts touches living, owned cultural
knowledge. Governance therefore belongs **in the type system**, not in a footer.

## Canonical concepts

- **OCAP® — Ownership, Control, Access, Possession.** First Nations communities own their cultural
  knowledge collectively and control how it is collected, used, and held. Stewardship/custodianship by
  an accountable party is the mechanism through which collective ownership is maintained.
- **CARE — Collective Benefit, Authority to Control, Responsibility, Ethics.** Complements the FAIR data
  principles by re-centering people and purpose. *Authority to Control* recognizes Indigenous rights to
  determine how they are represented in data per cultural-governance protocols; *Collective Benefit*
  requires the data ecosystem to benefit the community, not just the modeler.
- **Indigenous data sovereignty.** Draws on UNDRIP to re-center Indigenous rights against a long history
  of non-Indigenous collection-without-consent that harmed communities. Modeling cultural records is not
  neutral.
- **wampum.codes ethic.** Winger-Bearskin: contemporary code, like wampum, has social values embedded in
  it; the work is not to "correct for bias" after the fact but to **rewrite the code on ethical
  principles** from the start. Contributions should last **seven generations**; design is co-creation
  with community, not extraction from it.

## Key findings for our work

1. **Consent and custodianship are schema, not policy prose.** Belt and Reading objects carry
   custodianship/consent metadata; the generation layer (L4) reads it and can **refuse** to render
   content it has no authority to state — especially ELDER/sacred register.
2. **Cited, not authored.** Our seed belts are *public, community-taught* records (Two Row, Hiawatha,
   Dish with One Spoon, Covenant Chain). The architecture is reusable; specific community knowledge is
   not ours to add without consent. The line between "the loom" (sharable structure) and "the weave"
   (owned content) must be explicit in the data model.
3. **Seven-generations design.** Maps to the engine's living-record / maintenance semantics and to the
   repo's `archive_for_seven_generations` ceremony tooling — durability and accountability over time,
   not just at write time.
4. **Two-Eyed Seeing as governance, not just method.** Holding NCP (Western) and wampum (Indigenous)
   side-by-side is itself an OCAP/CARE stance: neither knowledge system is subordinated or absorbed.

## Cautions

- Do **not** ship community-specific belt content beyond what nations themselves publish without an
  explicit consent path. The provided presets are the safe, public baseline.
- "Authority to Control" means a community can ask that a representation change or be withdrawn — the
  system must support withdrawal/redaction, not just creation.
- Avoid pan-Indigenous flattening; attribute to specific nations.

## Engineering implications

- Add `custodianship` + `consent_state` to Belt and Reading types; L4 of the prompt-layering contract
  consults them and can decline.
- Support **withdrawal/redaction** of a reading or belt (Authority to Control), with audit, wired to
  existing OCAP-compliance and consent-gate tooling in the repo (`ocap_compliance_checker`,
  `mw_consent_grant`).
- Tag the derived package and packet for QMD federation so governance constraints travel with the data.

## Provenance notes

CARE (CODATA Data Science Journal, 2020) and OCAP (FNIGC) are canonical, live-verified governance
frameworks. wampum.codes / Winger-Bearskin verified via MIT CoCreation Studio. The UN GDC submission by
the WAMPUM Lab confirms CARE's active use in Indigenous data-sovereignty policy.

## Sources

- CARE Principles for Indigenous Data Governance — *Data Science Journal* (2020):
  https://datascience.codata.org/articles/dsj-2020-043
- OCAP® and CARE overview (Prairie College RDM guide):
  https://prairie.libguides.com/c.php?g=743719&p=5377198
- WAMPUM Lab — CARE submission to the UN Global Digital Compact:
  https://www.un.org/digital-emerging-technologies/sites/www.un.org.techenvoy/files/GDC-submission_WAMPUM_Lab_and_the_Collaboratory_for_Indigenous.pdf
- wampum.codes / Winger-Bearskin — MIT CoCreation Studio:
  https://cocreationstudio.mit.edu/wampum-codes-podcast-launches-indigenous-perspectives-on-tech-and-culture/
- *A New Tech Code for Seven Generations*: https://cocreationstudio.mit.edu/co-cr-new-mozilla-fellow/
</content>
