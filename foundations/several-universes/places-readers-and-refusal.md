# Places, readers and refusal

Date: 2026-12-24
Lane: Claude Opus 5.6 research lane
Sources: 32, of which 31 were opened and read (`places-readers-and-refusal.sources.yaml`)

This page continues three earlier ones and does not repeat them: `foundations/reciprocal-session-sharing-and-steering/delegated-authorization-and-agent-identity.md`, `foundations/reciprocal-session-sharing-and-steering/consent-and-third-party-material.md` and `foundations/wampum-narrative-engine/indigenous-data-sovereignty-and-cultural-protocol.md`.

## 1. The answer

1. A place is a recorded relation between one person or agent and one universe. It is offered, accepted, dated, and ended there without touching their other places.
2. A person without a place gets the same answer as for an address that does not exist, and that answer says so in plain words. Search, counts, links and notices give it too.
3. The administrator of the machine can read everything stored on it. The honest software says so before anyone writes.
4. An agent never reaches more than the person it acts for, and its own discretion is not a wall between two universes.
5. Communities that govern their own material ask for collective authority, conditions, and a right to know what is held. An owner with a list of readers provides none of these.

## 2. Terms

- **Relationship-based access control**: access decided by the relation between the owner and the person who asks. Fong credits the term to Gates (PRS02, PRS03).
- **Not found and forbidden**: 403 says the server understood and refuses. 404 says it found nothing "or is not willing to disclose that one exists" (PRS04).
- **Break-glass access, or emergency access**: a way in kept for emergencies, apart from daily work and watched at every use (PRS16).
- **Contextual integrity**: Nissenbaum's test of privacy. Information shared in one context carries that context's norms with it (PRS22).
- **Cultural protocol**: in Mukurtu, a set of access rules kept by named stewards inside a community (PRS25).
- **Label and Notice**: in Local Contexts, a Label is a community's own statement about its material. A Notice is an institution's or a researcher's statement that Indigenous interests exist (PRS26, PRS27).

## 3. Findings

### How a place is given, recorded and ended

**PR1. A place fits a small record: this person, this relation, this universe.** Zanzibar, Google's permission system, stores access in that form and lets a document take the viewers of the folder that holds it (PRS01). The form suits a universe that holds series and episodes. The machinery Google built around it answers a scale this factory does not have.

**PR2. The same two people can hold different relations in different contexts.** Fong gives a physician who treats a patient in one case and is a consultant in another. Relations "can be articulated or dissolved separately in each access context" (PRS02). A place in one universe therefore says nothing about another.

**PR3. Some places need two yeses.** Fong describes relations made by invitation and acceptance, "with the joint consent of the two participants" (PRS02). A reader who never accepted can be surprised to find their name in a list.

**PR4. A removal has to take effect before the next thing is added.** Zanzibar's authors name the failure. Alice removes Bob, new content arrives, and Bob sees it because an old copy of the list was used (PRS01).

**PR5. How far back a new reader sees is a separate choice.** Matrix rooms offer four settings: open to all, everything once you join, from your invitation, or from your arrival. The setting applies when a message is sent and cannot be tightened or loosened afterwards for what was already said (PRS19).

### What a person without a place is told

**PR6. The web standard allows hiding, and GitHub does it.** A server that wishes to hide a forbidden thing "MAY instead respond with a status code of 404" (PRS04). GitHub does this "to avoid confirming the existence of private repositories" (PRS05).

**PR7. Hiding confuses the people who should be let in.** A GitLab user wrote that where existence is no secret, one message for both cases "caused a **lot** of confusion". People looked for typing errors when a right was missing (PRS06). The same report quotes GitLab's page, which names both possibilities without choosing: "The page could not be found or you don't have permission to view it."

**PR8. The leaks come through the side doors.** Three are documented:
- Search. Büttcher and Clarke showed that removing forbidden files after ranking lets a user work out how many unreadable files contain a word (PRS07). Elastic warns of the same in its current product: a restricted user can "count how many inaccessible documents contain a given term" (PRS08).
- References. In GitLab, pages listing references between projects let outsiders determine that a private project exists (PRS10).
- Moves. Moving a GitLab issue from a private project to a public one disclosed the private labels and the private project's name (PRS09).

**PR9. The name and the content can have different visibility.** Mukurtu lets a steward keep a recording closed while its description stays findable. It also warns that an open protocol shows the name of a community whose page is closed (PRS25).

**PR10. An open refusal is not equally easy for everyone.** Rennie, Yunkaporta and Holcombe-James studied remote Aboriginal communities in central Australia and Cape York. Most people interviewed knew how to set a passcode. Obligations to kin made it hard to use one or to refuse openly, and some people hid their phones instead (PRS29).

### What the administrator of the machine can see

**PR11. Root reads everything.** The Linux manual says the superuser "is all-powerful, and bypasses all permissions restrictions when accessing files" (PRS11). File encryption protects a disk that is taken away. Against root, while the key is in use, it "usually" provides "no meaningful protection" (PRS12).

**PR12. Good practice is to say it.** Mukurtu's manual asks "Can the system administrator view all content?" and answers that administrators "do bypass cultural protocols" and that whoever holds the server can reach the database (PRS13). Mastodon's default policy says the operators of the server "may view such messages" (PRS15). GitHub lists the only occasions on which its staff open private content without consent (PRS14).

**PR13. The power is kept apart from daily work.** Mukurtu "strongly" recommends an ordinary manager account for most days and the administrator account only for repair (PRS13). Microsoft asks for an alert to other administrators each time an emergency account signs in (PRS16). A log kept on the same machine can be altered by the same administrator. That last sentence is my inference from PR11.

### Leaving

**PR14. Leaving ends future access and does not bring copies back.** GitHub deletes the private forks of a removed person and says that local copies "are retained" (PRS17). In Matrix a person who left still sees what they could see before, and nothing later (PRS19).

**PR15. Who keeps the work is decided by where it was put.** In a Google shared drive files belong "to the team instead of an individual" and stay when the member leaves (PRS18). This settles custody of the file. It does not settle authorship.

**PR16. A shared account makes both questions unanswerable.** In a study of shared work accounts, "all actions were tied with a single account", so nobody could tell who did what. When someone left, 19 percent of responses said nothing was done about the password (PRS30).

**PR17. A band's shared folder has the same trouble.** In a study of one band in Suzhou, the keyboardist deleted files believing them their own. They were "shared resources" (PRS31). Families with one computer decided about privacy "in the middle of a task", not when they sat down (PRS32).

### Agents

**PR18. An agent reaches only what both hold.** A GitHub App acting for a person can open only what the person may open and the app was also permitted to open. The action shows the person's picture with the app's badge (PRS20).

**PR19. A model's discretion does not separate two contexts.** In a 2024 study GPT-4 and ChatGPT passed information to people who should not have it 39 and 57 percent of the time in the most realistic test, "even though they are directly instructed to preserve privacy" (PRS21). Those models are old. The method, an instruction, is still what most agents rely on.

### Communities that govern their own material

**PR20. Ownership can be collective, and possession matters.** The First Nations Information Governance Centre (FNIGC) says a community "owns information collectively in the same way that an individual owns his or her personal information". It calls possession, the physical control of data, "the mechanism by which ownership can be asserted and protected" (PRS23).

**PR21. Communities ask to know.** FNIGC says First Nations must have access to information about themselves "regardless of where it is held" (PRS23). The CARE Principles say Indigenous Peoples determine the protocols, and take part in stewardship decisions, for data "held by other entities" (PRS24). A "not found" given to a community about its own material works against both. That conclusion is mine.

**PR22. One item can answer to several authorities.** A Mukurtu protocol can be shared by several communities, each with stewards. For comments on an item under several protocols, "the most restrictive protocol wins" (PRS25).

**PR23. Labels speak and do not lock.** Local Contexts Labels state a community's conditions and require "community decision-making" first (PRS26). Jane Anderson of Local Contexts says they are "deliberately not licenses" (PRS28). People outside the community use Notices, whose text "cannot be changed" (PRS27).

## 4. Cautions

- OCAP® is specifically First Nations. FNIGC says it is not a set of Indigenous principles in general, that each community may read it differently, and that its course is "not a license or an endorsement" (PRS23). No software can declare itself compliant.
- OCAP® is a registered trademark of the First Nations Information Governance Centre (FNIGC). The definition is at https://fnigc.ca/ocap-training/.
- The label templates belong to Local Contexts, which reserves all rights. Copying an icon into a form is not using a Label.
- PR10 describes two regions of Australia, and its authors do not offer it as a rule for all Aboriginal people. PR17 rests on one band in China and on households in the United States.
- PR7 is one user's report. I found no controlled study of what a refused person understands from "not found".
- PRS05, PRS08, PRS14, PRS16, PRS17, PRS18 and PRS20 are vendors describing their own products.

## 5. What it asks of a design

1. Record each place as its own dated entry: who, which universe, reads or makes, given by whom, accepted when, ended when (PR1, PR2, PR3).
2. Check the place at the moment of reading, never from a remembered copy (PR4).
3. Ask, when a reader is invited, whether they see what came before (PR5).
4. Use one sentence for "absent" and "no place", and name both possibilities: "Nothing here is open to you. Either this address does not exist or you have no place in it. You are signed in as ... If someone invited you, ask them." (PR6, PR7)
5. Give a person who already has a place, and asks for more than it allows, the real reason. They know the universe exists (PR4, PR7).
6. Filter before counting, ranking or notifying. Test search, counts, references, previews and moves with an account that has no place (PR8).
7. Let the owner choose apart whether the title is known and whether the content is open (PR9).
8. Let an owner leave a request unanswered without the asker being told of a refusal (PR10).
9. Show, before the first episode is opened, who administers the machine and that they can read everything (PR11, PR12).
10. Keep administration out of daily accounts, and send the owner a notice when it is used on their universe (PR13).
11. Write the terms of leaving at the time of inviting: what stays, whose name stays on it, what copy they take (PR14, PR15).
12. Give every person and every agent their own identity, also on one shared machine (PR16, PR17).
13. Give an agent the smaller of two reaches, and start it afresh in each universe with no memory from the other (PR18, PR19).
14. Let an episode name an authority other than the owner, able to restrict and to be told that the material is held (PR20, PR21, PR22).
15. Show a community's Label unaltered, and never let a member of the factory write one for a community (PR23).

## 6. Against the draft

In progress.

## 7. Not done

In progress.
