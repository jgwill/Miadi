# L2. Roles, responsibility assignment and stewardship

Lane L2 of personas-capabilities-and-research-stewardship. Opened 2026-11-22. Codes: F finding, C caution, I implication, S source.

## 1. Frameworks compared

| Framework | Field | Who / responsibility / permission | One actor, many roles | Many actors, one role | Source |
|---|---|---|---|---|---|
| CRediT, ANSI/NISO Z39.104-2022 | Scholarly publishing | Who is a named contributor. 14 roles name kinds of work on one output, for example Supervision, "oversight and leadership responsibility". No permission. "NOT intended to define what constitutes authorship." Publishers ask the submitting author to assign roles and contributors to confirm them (S2). | Allowed: a person "can ... be assigned to more than one CRediT role" | Allowed: "The same role can be assigned to multiple individuals." Degree (lead, equal, supporting) is optional and "not currently part of the CRediT standard" | S1-S4 |
| RACI / responsibility assignment matrix | Project management | Who is a person or role in a column. R, A, C, I are set per task row. Permission is not modelled | Not stated in the sources opened | Several R allowed. One A per task in "some project management theories". Variants add Support, Verifier, Signatory | S5, S6 |
| RBAC (Ferraiolo et al. 2001, basis of INCITS 359) | Access control | Who is a user, "a human being". A role is a "job function ... with some associated semantics regarding the authority and responsibility conferred". Permissions go to roles, never to users | Allowed, many-to-many. A session activates a subset. Static separation of duty bars assigning conflicting roles, dynamic bars activating them together | Allowed: "a single role can have many users" | S7-S10 |
| Object capabilities (Dennis and Van Horn 1966, Miller 2006) | Operating systems, languages | No role and no identity check. "A reference ... indivisibly combin[es] designation of the object, the permission to access it, and the means to access it." Authority is the "ability to cause effects", including through a proxy. Permission is relative to a frame, authority is invariant | Not applicable. Authority equals the references held, narrowed per task by least authority | Not applicable. A reference can be passed to several holders. Passing is the delegation act | S11, S12 |
| W3C PROV-O and PROV-DM | Provenance | An Agent "bears some form of responsibility for an activity". The role sits on the association of agent and activity, not on the agent. In delegation the delegator "retains some responsibility". Permission is not modelled | Allowed: one agent has two associations with one activity (illustrationist, stylist). prov:role "is allowed to occur multiple times" | Not restricted in the text opened. Role values are application-defined | S13, S14 |
| DAMA-DMBOK2 stewardship | Data governance | A steward is "a person whose job it is to manage the property of another person" (quoted by S15). Types: executive, coordinating, business, technical. The data owner is a business steward with approval authority | Not stated. Overlap implied, since an owner is a kind of business steward | Allowed: a coordinating steward leads business and technical stewards | S15, S16 |
| FAIR (Wilkinson et al. 2016) | Research data | Addresses "data publishers and stewards", machines and people. Names no roles. Authorization is left to the access protocol (A1.2) | Not addressed | Not addressed | S17 |
| CARE (Carroll et al. 2020) | Indigenous data governance | Indigenous Peoples "must be the ones to determine data governance protocols". Responsibility falls on those working with the data. A guide for "data producers, stewards, and publishers" | Not addressed | Not addressed. Stewards and users apply CARE and FAIR "in tandem" | S18 |
| OCAP (FNIGC) | First Nations data governance | Ownership is collective. "Possession or stewardship ... refers to the physical control of data." "Ownership is distinct from stewardship." The steward is an institution accountable to the group. "Not a doctrine or a prescription" | Not addressed | Not addressed. The community decides "why, how, and by whom" | S19, S20 |
| Role theory (Biddle 1986, Jackson and Schuler 1985) | Sociology, organizational behaviour | Persons are "members of social positions" and hold expectations for their own behaviour and others'. Permission is not a core term | Allowed. Conflict is "conflicting demands of various people" (Kahn item). Ambiguity is being "unclear on just what the scope and responsibilities of your job are" | Implied by membership of a position. Not examined in the abstract opened | S21, S22 |

## 2. Canonical concepts

- **Actor.** PROV Agent (Person, SoftwareAgent, Organization), RBAC user, CRediT contributor, capability holder. RBAC limits a user to a human "for simplicity" and names "intelligent autonomous agents" as an extension left aside.
- **Role.** Four meanings: a job function carrying authority and responsibility (RBAC), a function in one activity (PROV), a kind of contribution to one output (CRediT), a bundle of expectations on a position (role theory).
- **Responsibility and accountability.** In RACI, R does the work and A answers for it. In PROV, responsibility stays with a delegator.
- **Permission and authority.** Permission is a direct grant. Authority is what a holder can cause, including through others (Miller).
- **Delegation.** PROV actedOnBehalfOf and capability passing.
- **Steward.** Manages something on behalf of its owner (DAMA, OCAP).
- **Separation of duty.** A constraint on which roles one actor may hold or activate together.

## 3. Findings

**F1.** CRediT, RACI and PROV record a role per output, task or activity. RBAC and role theory attach roles to standing positions or accounts. PROV, built to record who did what, puts the role on the assignment.

**F2.** Only RBAC and capabilities separate permission from the actor. RBAC grants permissions to roles. Capabilities drop roles and grant authority by reference. CRediT, RACI, PROV and DAMA record responsibility and grant nothing. RBAC's role definition still bundles "authority and responsibility".

**F3.** Every framework that speaks to it lets one actor hold several roles and several actors share one. The limits are RBAC separation-of-duty constraints and, in some theories, one Accountable per task.

**F4.** Delegation leaves responsibility with the delegator (PROV). Sub-agent work needs a recorded delegator as well as a performer.

**F5.** A steward acts for someone else. DAMA gives approval authority to the data owner, OCAP separates ownership from stewardship, CARE places Authority to Control with the people the data concerns.

**F6.** Role theory gives three review checks: conflicting expectations, unclear scope, excess demand ("role conflict in the form of overload", S22). The evidence for effects on performance is weak (S22).

## 4. Cautions

**C1.** "Role", "steward" and "responsibility" change meaning between frameworks. CARE uses Responsibility as a principle, RACI as a task letter.

**C2.** RBAC, RACI and role theory assume human actors. Applying them to personas is extrapolation.

**C3.** Not opened: PMBOK Guide, DMBOK2, INCITS 359, Sandhu 1996 full text, PMI RACI blog. Biddle and Brand were read at abstract level. RACI rules come from Wikipedia.

**C4.** CARE and OCAP are held by Indigenous communities. This lane reports their text. Application belongs to those holders. OCAP carries the ® mark of FNIGC (S19).

**C5.** Sources disagree on whether CRediT degree of contribution is in the standard. S2 says it is not.

## 5. Implications for a stewardship contract with roles

**I1.** Name each duty by the work it covers (the CRediT and RACI pattern), with a scope sentence each. This addresses role ambiguity.

**I2.** Record assignments as packet, persona and duty (the PROV pattern), not inside the persona definition. One persona can then hold several duties, and several personas can share one.

**I3.** For each duty and packet, require at least one responsible holder and exactly one accountable holder. Check that the duties held across personas cover the whole object.

**I4.** List the permissions each duty needs in a separate table, assigned to duties as RBAC assigns them to roles. A persona gets them only while it holds the duty on that packet. List forbidden duty combinations, for example drafting and sole approval of the same claim.

**I5.** Record the delegator when a persona hands work to a sub-agent. The delegator keeps responsibility.

**I6.** Where a packet touches Indigenous data, name which people hold the decision. How CARE and OCAP apply is for them to say.

## 6. Sources

All opened 2026-11-22.

- **S1.** NISO CRediT terms and definitions list. https://groups.niso.org/higherlogic/ws/public/download/31067/CRediT_Taxonomy_Terms_and_Definitions_list/latest. Verified: true.
- **S2.** CRediT implementation guidance. https://credit.niso.org/implementing-credit/. Verified: true.
- **S3.** ANSI/NISO Z39.104-2022. doi:10.3789/ansi.niso.z39.104-2022, https://www.niso.org/publications/z39104-2022-credit. Verified: true (page and Crossref record).
- **S4.** Brand et al. 2015, Learned Publishing 28(2). doi:10.1087/20150211. Verified: true (abstract only, publisher blocked).
- **S5.** Responsibility assignment matrix, Wikipedia. https://en.wikipedia.org/wiki/Responsibility_assignment_matrix. Verified: true (secondary).
- **S6.** PMBOK Guide 5th and 7th editions, PMI RACI blog https://www.pmi.org/blog/stakeholder-management-raci. Verified: false (cited via S5, blog blocked).
- **S7.** Ferraiolo et al. 2001, ACM TISSEC 4(3). doi:10.1145/501978.501980, text at https://www.profsandhu.com/cs6393_s20/FSetal-2001.pdf. Verified: true.
- **S8.** NIST RBAC FAQ https://csrc.nist.gov/projects/role-based-access-control/faqs and project page https://csrc.nist.gov/projects/role-based-access-control. Verified: true.
- **S9.** Sandhu et al. 1996, IEEE Computer 29(2). doi:10.1109/2.485845. Verified: false (record confirmed, text not readable).
- **S10.** ANSI INCITS 359-2004, revised 2012. No URL. Verified: false.
- **S11.** Dennis and Van Horn 1966, CACM 9(3). doi:10.1145/365230.365252, text at https://cs.ucf.edu/courses/cop6614/fall2005/dennis-vanhorn.pdf. Verified: true.
- **S12.** Miller 2006, Robust Composition, Johns Hopkins PhD thesis. Copy at https://lispmeister.github.io/file/2011/06/6365052-robust-composition-mark.s.miller-thesis.pdf. No DOI. Verified: true.
- **S13.** PROV-O, W3C Recommendation 2013-04-30. https://www.w3.org/TR/prov-o/. Verified: true.
- **S14.** PROV-DM, W3C Recommendation. https://www.w3.org/TR/prov-dm/. Verified: true (sections 2, 5, 6 read).
- **S15.** Data Steward, GCcollab wiki, citing DMBOK2 pp. 76-77. https://wiki.gccollab.ca/Data_Steward. Verified: true (secondary).
- **S16.** DAMA-DMBOK2 (2017). https://www.dama.org/cpages/body-of-knowledge (page has no stewardship text). Verified: false.
- **S17.** Wilkinson et al. 2016, Scientific Data 3. doi:10.1038/sdata.2016.18, https://pmc.ncbi.nlm.nih.gov/articles/PMC4792175/. Verified: true.
- **S18.** Carroll et al. 2020, Data Science Journal 19(1):43. doi:10.5334/dsj-2020-043. Verified: true.
- **S19.** FNIGC, The First Nations Principles of OCAP, brochure 2022. https://fnigc.ca/wp-content/uploads/2022/10/OCAP_Brochure_20220927_web.pdf. Verified: true.
- **S20.** FNIGC, OCAP: The Path to First Nations Information Governance, 2014. https://fnigc.ca/wp-content/uploads/2020/09/5776c4ee9387f966e6771aa93a04f389_ocap_path_to_fn_information_governance_en_final.pdf. Verified: true.
- **S21.** Biddle 1986, Annual Review of Sociology 12:67-92. doi:10.1146/annurev.so.12.080186.000435. Verified: true (abstract only, publisher blocked).
- **S22.** Jackson and Schuler 1985, OBHDP 36:16-78. doi:10.1016/0749-5978(85)90020-2, text at https://www.smlr.rutgers.edu/sites/default/files/Documents/Faculty-Staff-Docs/AMetaAnalysisandConceptualCritique.pdf. Verified: true.
