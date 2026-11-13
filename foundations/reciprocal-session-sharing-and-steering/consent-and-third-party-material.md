# Consent and third-party material in a shared work session

Date 2026-11-12. Method: deep-research-foundations lane (field `consent-and-third-party-material`) for the Tide Share packet. Verification: 25 sources, 24 opened on 2026-11-12 (17 full, policy or file text, 5 docs or publisher pages, 2 abstracts), 1 not opened (Nissenbaum 2010, metadata only). Builds on the two consent layers in `rispecs/hosted-witness-service/02-intent.md` (Boundaries) without repeating them.

## Canonical concepts

- **Dynamic consent**: a digital channel where a person changes their consent choices over time, chooses per purpose, and hears back about use.
- **Withdrawal levels**: no further contact, no further access, no further use. Each stops something different. None reaches use already made.
- **Contextual integrity**: a flow of information is appropriate when it fits the norms of its context. A flow has a sender, a recipient, a subject, a type of information and a transmission principle.
- **Co-owned item** and **multiparty privacy conflict**: an item that affects several people's privacy, and the conflict when their preferences differ.
- **Person mentioned** and **person on the record**: the line drawn in jgwill/Miadi#962. A person mentioned holds nothing back. A person whose own voice, words, screens or image are shown has a release agreed before the production starts.
- **Collective consent**: a community's agreement on how its information is used. It sits beside each individual's consent and replaces neither.
- **Sensitivity label**: metadata that classifies an item, stays with it, and enforces settings wherever it goes.

## Findings

**CO1.** Kaye et al. define dynamic consent as an interface where preferences "can be modified over time", choices are made per project, and a person can exclude one kind of use without leaving the study. Teare et al. report that consent fatigue is "one of the criticisms routinely levelled" at it and that evidence of real use is thin. Budin-Ljøsne et al. write that participants "should not have to take responsibility for making decisions regarding complex issues". [co-kaye-2015, co-teare-2021, co-budin-ljosne-2017]

**CO2.** Melham et al. state that "past uses of data and samples cannot be undone" and describe three levels (no further contact, access, use). Quebec's CARTaGENE biobank states that data already used cannot be withdrawn from current or completed studies. TCPS 2 Article 3.1 says consent "can be withdrawn at any time" and that withdrawal of data "may not be possible", and the consent process must say so beforehand. GDPR Article 7(3) says withdrawal does not affect earlier processing. [co-melham-2014, co-tcps2-ch3, co-gdpr]

**CO3.** Nissenbaum names two kinds of informational norm, appropriateness and flow, and contextual integrity "is violated when either of the norms is violated". Barth et al. formalise it and state that the subject of a message matters as much as its sender and recipient. A common family of transmission principles turns on the subject's awareness and consent. In Tide Share the owner sends, the participant receives, and a third party can be the subject. [co-nissenbaum-2004, co-barth-2006, co-nissenbaum-2010]

**CO4.** Such and Criado show that mainstream platforms let only the uploader set an item's privacy, and they count comments that mention people among co-owned items. Majority voting shares a sensitive item against one person's wishes, and veto blocks sharing that most people want. Their CACM paper names collaborative software and cloud documents as places where every co-owner "should have a say". [co-such-criado-2016, co-such-criado-2018]

**CO5.** In Such et al.'s survey of 496 uploaders and 537 co-owners, 96% of co-owners were never asked before a photo was shared and 90% of conflicts were handled after sharing. A frequent theme was that the damage "could not be rectified". Co-owners included people depicted, the author, people whose house, car or child appeared, and people tagged but not shown. Most access-control frameworks assume co-owners "are known in advance", which the study found false. [co-such-2017]

**CO6.** Humbert et al. survey interdependent privacy: a person's privacy depends on data others share, and research on it has run in separate communities. [co-humbert-2019]

**CO7.** TCPS 2 Article 10.4 asks researchers to record each participant's consent where their identity will be disclosed. Article 10.3 requires a justified exception to observe people in virtual settings where they have a reasonable expectation of privacy. Chapter 2 weighs risk "whether to participants or to third parties". The policy separates people who take part and are identified from people referred to, the line of jgwill/Miadi#962. The multiparty privacy literature (CO4, CO5) draws a wider line that counts mentions. [co-tcps2-ch10, co-tcps2-ch2, co-miadi-962]

**CO8.** TCPS 2 Chapter 9 says engagement with leadership "is not a substitute for seeking consent from individual participants" (9.3). Restrictions on traditional or sacred knowledge belong in the research agreement (9.8). Personal information reaches community partners only with each participant's approval (9.16). Secondary use of identifiable information from an Indigenous community needs REB review and individual consent (9.20). [co-tcps2-ch9]

**CO9.** FNIGC states that a community "owns information collectively in the same way that an individual owns his or her personal information". It calls possession "the mechanism by which ownership can be asserted and protected". FNIGC states that OCAP® is specific to First Nations, not pan-Indigenous. CARE's Authority to Control says Indigenous Peoples determine governance protocols, also for data "held by other entities". [co-fnigc-ocap, co-care-2020]

**CO10.** A Purview sensitivity label sits in clear-text metadata and "stays with the content". An item has one label, ordered by priority, and a label policy can require a justification for lowering it, which administrators can read. A Teams meeting can inherit the highest-priority label of files shared into it, but not of files shown by screen share. Copy prevention "can't prevent screen captures". A recording keeps its label when the meeting label changes later. Guests cannot see labels. [co-ms-purview-labels, co-ms-purview-meetings]

**CO11.** Teams can require that "participants give their explicit consent to be recorded or transcribed". Labels classify what the organisation holds, and recording consent asks each person present. Neither asks an absent person whose work appears. [co-ms-teams-recording, co-ms-purview-labels]

**CO12.** Das and Kramer found 71% of 3.9 million Facebook users wrote content and then withheld it at least once in 17 days. Typed text that is never sent is often a decision not to disclose. [co-das-kramer-2013]

**CO13.** Wilson describes Indigenous research as "the ceremony of maintaining accountability to these relationships". Kaye's two-way channel and Melham's framing of withdrawal as "negotiating research relationships" treat consent as a relationship that continues. Here consent meets the reciprocity lane. [co-wilson-2008, co-kaye-2015, co-melham-2014]

## What it means for Tide Share

(interpretation) marks this lane's reading, not a source's claim.

### Q7: flagging someone else's private work

1. **Flag the material, not the session owner.** A flag names whose material it is, what kind (their own work, their words or screens, community material), and the flow it allows. Following #962, a mention gets no flag that holds anything back. (interpretation, CO3, CO7)
2. **The session takes its strictest flag.** As with Purview inheritance, an offered session behaves at the highest flag any of its items carries. Lowering or removing a flag writes a reason to the record. (CO10)
3. **Flags must act before the flow.** Most multiparty conflicts were handled after sharing, when the harm had happened. Material that leaves by screen share or screenshot escapes labels. Tide Share has to withhold flagged material before a participant sees it. (CO5, CO10)
4. **More than the owner can raise a flag.** Co-owners are often unknown in advance. A participant who recognises someone's work can raise a flag that only restricts. The third party answers on their own link, as the factory's participant consent request already does. (interpretation, CO5, co-hws-intent)
5. **Community material has its own authority.** The owner's offer cannot authorise flows of First Nations community material. That needs the community's agreement and each person's consent. (CO8, CO9)

How a flag behaves at each level:

| level | flagged material |
|---|---|
| L1 read | The participant sees that something is withheld and its kind, not the content. A flag raised mid-session applies from that moment. The record keeps who read before it, because reading cannot be withdrawn (CO2). |
| L2 steer | A steer that would make the agent open or print flagged material waits for the owner. The agent's reply passes through the same withholding. (interpretation) |
| L3 instruct | A new mission cannot take flagged material as input unless the third party agreed to that purpose. This is purpose-level consent, as in dynamic consent and TCPS 2 9.20. (CO1, CO8) |
| L4 contribute | Work built on flagged material leaves the session's context. A release or consent comes first, because after publication withdrawal reaches only future use, and GDPR 17(2) asks only "reasonable steps" to reach copies. (CO2) |

### Q3: what is offered

- **Live session**: flows reach people watching now. Revocation works as "no further access". (CO2)
- **History**: offering history sends past flows to recipients nobody expected when they happened. Scan for flags first. (CO3)
- **Drafts**: an unsent line is often a choice not to disclose (CO12). The sibling spec already warns that the capture holds what a person types. Keep drafts off by default (interpretation).
- **Files**: files most often hold another person's own work. A flag set on a file stays with it wherever it is copied. (CO10)

### Q4: two owners of one session

Owner-only settings are the failure CO4 describes, and fixed majority or veto rules each fail one way. One rule fits: widening a flow needs every co-owner, and narrowing it by any co-owner takes effect alone. Purview's justification for lowering a label and TCPS 2 9.3 (one party's consent does not stand for another's) point the same way. (interpretation, CO4, CO8, CO10)

## Questions for Guillaume's session

**QCO1.** When a session shows another person's own work, such as their code or message, is that "on the record" under #962, a third category, or a mention? The answer decides whether a release per person suffices or each item needs a flag.

**QCO2.** Can a mention ever hold something back when it carries a sensitive detail about the named person, such as health or a conflict? The answer decides whether flags look only at whose material it is or also at what is said about whom.

**QCO3.** Who may raise a flag: the owner, any participant, or the third party on their own link? The answer decides whether a non-owner can restrict an offer.

**QCO4.** When a flag arrives after a participant has read the material, what is asked of that participant? The answer decides whether Tide Share asks the reader to commit to "no further use" or only records the read.

**QCO5.** Are drafts never offered, offered per session by the owner, or offered only at L2 and above? The answer decides whether unsent lines are captured for sharing at all.

**QCO6.** With two owners, does an offer need both, and can either revoke alone? The answer decides whether an offer holds one owner or a list with a consent state for each.

**QCO7.** When a session holds First Nations, Inuit or Métis community material, is the offer refused until a community agreement exists, or does it record a named community contact? The answer decides whether a community flag blocks the offer.

**QCO8.** Which withdrawal levels does Tide Share give a third party, an owner and a co-owner? The answer decides whether L4 contributions must be traced, since "no further use" needs to know where material went.

## Cautions

- Dynamic consent and withdrawal evidence comes from biobanks. Its use for live agent sessions is inferred.
- Multiparty privacy evidence comes from photos on social media, not from terminals or code.
- Purview labels express an organisation's classification. They are not a third party's consent, and guests cannot see them.
- OCAP® covers First Nations only. Inuit and Métis governance is not covered here. OCAP® is a registered trademark of the First Nations Information Governance Centre (FNIGC), https://fnigc.ca/ocap-training/.
- GDPR is cited only for what withdrawal does. Quebec law and retention are in `audit-provenance-and-retention.md`.
- The ruling in #962 draws a narrower line than the multiparty privacy literature. This file reports both and does not override the ruling. CO2 applies to its open step on how a person withdraws a release.
- Nissenbaum 2010 was not opened. No claim rests on it alone.

## Sources

| id | title | URL or DOI | verified | via |
|---|---|---|---|---|
| co-hws-intent | hosted-witness-service 02 Intent | /workspace/repos/jgwill/miadi-orchestration-kit/rispecs/hosted-witness-service/02-intent.md | true | file read |
| co-miadi-962 | jgwill/Miadi#962 | https://github.com/jgwill/Miadi/issues/962 | true | issue body |
| co-kaye-2015 | Kaye et al. 2015, Dynamic consent: a patient interface | doi:10.1038/ejhg.2014.71 | true | full text (PMC4130658) |
| co-budin-ljosne-2017 | Budin-Ljøsne et al. 2017, Dynamic Consent: a potential solution | doi:10.1186/s12910-016-0162-9 | true | full text (PMC5264333) |
| co-teare-2021 | Teare et al. 2021, Reflections on dynamic consent | doi:10.1038/s41431-020-00771-z | true | full text (Europe PMC) |
| co-melham-2014 | Melham et al. 2014, The evolution of withdrawal | doi:10.1186/s40504-014-0016-5 | true | full text (Europe PMC) |
| co-tcps2-ch2 | TCPS 2 (2022), Chapter 2 | https://ethics.gc.ca/eng/tcps2-eptc2_2022_chapter2-chapitre2.html | true | policy text |
| co-tcps2-ch3 | TCPS 2 (2022), Chapter 3 | https://ethics.gc.ca/eng/tcps2-eptc2_2022_chapter3-chapitre3.html | true | policy text |
| co-tcps2-ch9 | TCPS 2 (2022), Chapter 9 | https://ethics.gc.ca/eng/tcps2-eptc2_2022_chapter9-chapitre9.html | true | policy text |
| co-tcps2-ch10 | TCPS 2 (2022), Chapter 10 | https://ethics.gc.ca/eng/tcps2-eptc2_2022_chapter10-chapitre10.html | true | policy text |
| co-gdpr | GDPR, Articles 7(3) and 17(2) | https://eur-lex.europa.eu/legal-content/EN/TXT/HTML/?uri=CELEX:32016R0679 | true | policy text |
| co-nissenbaum-2004 | Nissenbaum 2004, Privacy as Contextual Integrity | https://digitalcommons.law.uw.edu/wlr/vol79/iss1/10/ | true | full text (author copy) |
| co-nissenbaum-2010 | Nissenbaum 2010, Privacy in Context | doi:10.1515/9780804772891 | false | DOI metadata only |
| co-barth-2006 | Barth et al. 2006, Privacy and contextual integrity | doi:10.1109/SP.2006.32 | true | full text (author copy) |
| co-such-criado-2016 | Such, Criado 2016, Resolving Multi-Party Privacy Conflicts | doi:10.1109/TKDE.2016.2539165 | true | full text (arXiv 1507.04642v2) |
| co-such-2017 | Such et al. 2017, Photo Privacy Conflicts in Social Media | doi:10.1145/3025453.3025668 | true | full text (author copy) |
| co-such-criado-2018 | Such, Criado 2018, Multiparty privacy in social media | doi:10.1145/3208039 | true | full text (accepted version) |
| co-humbert-2019 | Humbert et al. 2019, A Survey on Interdependent Privacy | doi:10.1145/3360498 | true | abstract |
| co-das-kramer-2013 | Das, Kramer 2013, Self-Censorship on Facebook | doi:10.1609/icwsm.v7i1.14412 | true | abstract |
| co-fnigc-ocap | FNIGC, The First Nations Principles of OCAP® | https://fnigc.ca/ocap-training/ | true | docs page |
| co-care-2020 | Carroll et al. 2020, The CARE Principles | doi:10.5334/dsj-2020-043 | true | full text |
| co-wilson-2008 | Wilson 2008, Research Is Ceremony | https://fernwoodpublishing.ca/book/research-is-ceremony-shawn-wilson | true | publisher page |
| co-ms-purview-labels | Microsoft, Learn about sensitivity labels | https://learn.microsoft.com/en-us/purview/sensitivity-labels | true | docs page |
| co-ms-purview-meetings | Microsoft, Sensitivity labels for Teams meetings and chat | https://learn.microsoft.com/en-us/purview/sensitivity-labels-meetings | true | docs page |
| co-ms-teams-recording | Microsoft, Teams recording policies | https://learn.microsoft.com/en-us/microsoftteams/meeting-recording | true | docs page |
