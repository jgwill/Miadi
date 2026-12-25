# Places, readers and refusal

Date: 2026-12-24
Lane: Claude Opus 5.6 research lane
Sources: 31, all opened, several read in part (`places-readers-and-refusal.sources.yaml`)

Three earlier pages come first and are not repeated here: `foundations/reciprocal-session-sharing-and-steering/delegated-authorization-and-agent-identity.md`, `foundations/reciprocal-session-sharing-and-steering/consent-and-third-party-material.md` and `foundations/wampum-narrative-engine/indigenous-data-sovereignty-and-cultural-protocol.md`.

## 1. The answer

1. A place is a recorded relation between one person or agent and one universe. It is offered, accepted, dated, and ended there without touching their other places.
2. A person without a place gets the answer of an address that does not exist, in words that name both possibilities. Search, counts, citations, chosen names and moves have to keep the same silence.
3. The administrator of the machine can read what is stored on it. Honest software says so to everyone who writes there.
4. An agent acting for a person reaches only what both may reach. An instruction to be discreet does not keep two universes apart.
5. Communities that govern their own material ask for collective authority, conditions, and to know what is held. An owner with a list of readers provides none of these.

## 2. Terms

- **Relationship-based access control**: access decided by the relation between the owner and the one who asks. Fong credits the term to Gates, 2007 (PRS02).
- **Forbidden and not found**: 403 says the server understood and refuses. 404 says it found nothing "or is not willing to disclose that one exists" (PRS03).
- **Emergency access**, also called break-glass: a way in kept for emergencies, watched at every use (PRS15).
- **Contextual integrity**: Nissenbaum's test of privacy. Personal information shared in one context "is always tagged with that context" (PRS21).
- **Cultural protocol**: in Mukurtu, access rules kept by stewards inside a community (PRS24).
- **Label and Notice**: in Local Contexts, a community makes Labels about its own material. Institutions and researchers use Notices to recognize Indigenous interests (PRS26).

## 3. Findings

### Giving and ending a place

**PR1. A place fits a small record: this person, this relation, this universe.** Zanzibar, Google's permission system, stores access in that form. The viewers of a folder can be viewers of its documents (PRS01). The form suits universes, series and episodes. The machinery around it answers a scale this factory does not have.

**PR2. A relation belongs to its context.** Relations "can be articulated or dissolved separately in each access context" (PRS02). A place in one universe says nothing about another.

**PR3. Some relations need two yeses.** Fong describes relations made by invitation and acceptance (PRS02). A person who never accepted can be surprised to find their name on a list.

**PR4. A removal has to take effect before the next thing is added.** Alice removes Bob, new content arrives, and Bob sees it because an old list was used. Zanzibar was designed against this (PRS01).

**PR5. How far back a new reader sees is a separate choice.** A Matrix room chooses among four settings: open to all, everything once you join, from your invitation, or from your arrival. What was said under a closer setting cannot be opened to newcomers later (PRS18).

### What a person without a place is told

**PR6. The web standard allows hiding, and GitHub does it.** A server that wishes to hide a forbidden thing "MAY instead respond with a status code of 404" (PRS03). GitHub does so "to avoid confirming the existence of private repositories" (PRS04).

**PR7. Hiding confuses people who should be let in.** A GitLab user reported that one message for both cases caused "a lot of confusion" where existence was no secret. People looked for typing errors when a right was missing. GitLab's page names both cases: "The page could not be found or you don't have permission to view it." (PRS05)

**PR8. Existence leaks by other ways than the page.** In GitLab, private projects became known through pages listing references, through testing whether a name was taken, and through moving an issue to a public project (PRS08). A search that ranks first and hides afterwards reveals how many unreadable files contain a word (PRS06). Elastic's manual gives the same warning about its product (PRS07). MITRE lists a difference in response time as a weakness too (PRS09).

**PR9. A name and a content can have different visibility.** Mukurtu lets a recording stay closed while its description can be found. It warns that one open protocol shows the name of a community whose page is closed (PRS24).

**PR10. Refusing openly is not equally easy for everyone.** Rennie, Yunkaporta and Holcombe-James worked with remote Aboriginal communities in central Australia and Cape York. Most people interviewed could set a passcode. Obligations made it hard to use one or to refuse, and some women hid a second phone (PRS28).

### What the administrator can see

**PR11. Root reads everything.** The superuser "bypasses all permissions restrictions when accessing files" (PRS10). File encryption protects a disk that is taken away. Against root, while the key is in use, it "usually" provides "no meaningful protection" (PRS11).

**PR12. Good practice says it.** Mukurtu's manual asks "Can the system administrator view all content?" and answers that administrators "do bypass cultural protocols" (PRS12). Mastodon's default policy says the server's operators "may view such messages" (PRS14). GitHub lists the occasions on which its staff open private content without consent (PRS13).

**PR13. The power is kept apart, and it has a use.** Mukurtu recommends an ordinary account for daily work. It keeps the administrator as the backup when a steward leaves or is locked out (PRS12). Microsoft asks for an alert to other administrators whenever an emergency account signs in (PRS15).

### Leaving

**PR14. Leaving ends future access and brings no copy back.** GitHub deletes the private forks of a removed person, and copies on their own machine "are retained" (PRS16). In Matrix a person who left still sees what they could see before, and nothing later (PRS18).

**PR15. Who keeps the work depends on where it was put.** In a Google shared drive, files "belong to the team instead of an individual" and stay when a member leaves (PRS17). That settles custody. It does not settle authorship.

**PR16. Sharing without separate identities loses who did what.** With shared work accounts, "all actions were tied with a single account". When someone left, 19 percent of answers said nothing was done (PRS29). In one band's shared library in Suzhou, a member deleted another's files: "I mistakenly believed that the materials were mine" (PRS30). Families sharing a computer decided about privacy "in the middle of a task", not when they sat down (PRS31).

### Agents

**PR17. An agent acting for a person reaches only what both may reach.** A GitHub App works this way, and its action shows the person's picture with the app's badge (PRS19).

**PR18. Discretion does not separate two contexts.** In a 2024 study, GPT-4 and ChatGPT passed information to the wrong people 39 and 57 percent of the time in the test closest to real work, "even though they are directly instructed to preserve privacy" (PRS20).

### Communities that govern their own material

**PR19. Ownership can be collective, and possession matters.** The First Nations Information Governance Centre (FNIGC) says a community "owns information collectively in the same way that an individual owns his or her personal information". It calls possession "the mechanism by which ownership can be asserted and protected" (PRS22).

**PR20. Communities ask to know.** FNIGC says First Nations must have access to information about themselves "regardless of where it is held" (PRS22). The CARE Principles ask that Indigenous Peoples determine the protocols, also for data "held by other entities" (PRS23). My inference: a "not found" given to a community about its own material works against both.

**PR21. One item can answer to several authorities, and its rules travel with it.** Several communities can share one Mukurtu protocol. For comments on an item under several protocols, "the most restrictive protocol wins" (PRS24). A collection can be exported and brought back without losing its protocols (PRS25).

**PR22. Labels speak and do not lock.** Using them requires "community decision-making" (PRS26). Jane Anderson of Local Contexts says they are "deliberately not licenses" (PRS27).

## 4. Cautions

- OCAP® is a registered trademark of the First Nations Information Governance Centre (FNIGC), https://fnigc.ca/ocap-training/. FNIGC says the principles are First Nations and not Indigenous in general, and that a community may interpret them in its own way. Software cannot declare itself compliant.
- The label icons and template texts belong to Local Contexts, all rights reserved.
- PR10 describes two regions of Australia. PR16 rests on one band in China, and on workers and families in the United States.
- PR7 is one user's report. PR18 tested models that are now old.
- PRS04, PRS07, PRS13 and PRS15 to PRS19 describe products or protocols in their makers' words.

## 5. What it asks of a design

1. Record each place with who gave it, its words, when it was accepted and when it ended (PR1, PR2, PR3).
2. Read the place at the moment of the act, never from a remembered copy (PR4).
3. Ask, at the invitation, whether the person sees what came before (PR5).
4. Use one sentence for both cases: "Nothing here is open to you. Either this address does not exist, or you have no place in it. If someone invited you, ask them." (PR6, PR7)
5. Give the real reason to a person who has a place and asks for more than it allows. They already know the universe exists (PR7).
6. Test search, counts, citations, chosen names, moves and response times with an account that has no place (PR8).
7. Let the owner decide apart whether the name is known and whether the content is open (PR9).
8. Let an owner leave a request unanswered without the asker being told of a refusal (PR10).
9. Say who administers the machine to every person given a place, not to the owner only (PR11, PR12).
10. Name an emergency route, and tell the owner each time it is used (PR13).
11. Say at the invitation what stays when one leaves, and whose name stays on it (PR14, PR15, PR16).
12. Bound an agent by its own place and its person's, and enforce it on reading as well as writing (PR17, PR18).
13. Let material name an authority other than the owner, who can restrict it and be told it is held. Show a community's Label as it is, and write none for them (PR19, PR20, PR21, PR22).

## 6. Against the draft

V rules and questions Q are in the Miadi draft. S rules and questions K are in the kit draft.

**Supported.** V2 (PR1). V3's choice to hide (PR6). V5 and the test T2, which give the factory's `admin` role no entry (PR13). V6, which says it before anything is written (PR11, PR12). S4, one session for one universe (PR18). S8, an agent's own place (PR2).

**Contradicted**, coded X.

- **X1. V8 breaks V3.** V3 promises that a person with no place learns "not its title, not its existence". V8 shows them the address of a cited episode, and the address contains the universe's id. GitLab repaired the same fault in its reference pages (PR8). S9 names both universes in a refusal, and the kit's launcher says who can give a place. Both do the same to someone who has none. Remedy: the owner chooses whether the name may be known (PR9). Until they say yes, a page shows "an episode in a universe not open to you", and the tool warns the person who cites.
- **X2. V4 breaks V3 as well.** One `public` episode shows the name of a universe whose readers are `members`. Mukurtu warns about exactly this (PR9). The page should say so before the owner marks it.
- **X3. V15 is not true beside V2.** V15 calls the repository and the memory store "the whole" of a universe. V2 keeps the places on the factory's wheel. The universe would arrive on its new machine without its readers and makers, or the terms given to them. The places should be exported with it (PR19, PR21).
- **X4. S9 guards writing only.** The kit promises a companion that reads one universe "and no other". No rule enforces the reading, and case C2 relies on the agent declining. A session whose account can read the files can read any universe on the host (PR11, PR18).
- **X5. K2 leaves the diary with the agent.** A diary about one universe then goes into work for another person. It should stay in the universe it was written about (PR18, and Nissenbaum in section 2).

**Left out**, coded L.

- **L1.** How a place ends, when it takes effect, what a maker who leaves can still see, and whose name stays on their work (PR4, PR14, PR15, PR16). The Place record has no dates.
- **L2.** Acceptance by the person invited, and how much of the past they see (PR3, PR5).
- **L3.** The words of the refusal (PR7), and asking for a place without forcing an open refusal (PR10).
- **L4.** Choosing an id that is taken reveals a hidden universe (PR8). V17 needs an answer for that, and advice not to put a person's name in an id.
- **L5.** What happens when the owner is unreachable. V5 closes the ordinary way in and opens no emergency one (PR13).
- **L6.** The agent whose person has no place. S8 bounds the agent and not what it tells its person (PR17).
- **L7.** S13 leaves transcripts on the old host. The owner should be told so before the move (PR14).
- **L8.** Any authority besides the owner. V1 has one owner. V4 uses `community` for an audience the owner chooses, which is not what FNIGC or Mukurtu mean by a community (PR19, PR20, PR21). Pages can say "the readers of this universe" while the files keep the old value.

## 7. Not done

- Gates 2007 did not open. It is known here through Fong.
- FNIGC's site refused automated reading. Its page was read in the Internet Archive copy of 2026-12-22. That page gives the rules for citing OCAP®. I found no separate terms of use.
- Kapadia, Sampemane and Campbell 2004, on explaining a refusal without revealing the policy, was seen as an abstract only. Mazurek and others 2011, on asking for access at the moment of need, did not open. Neither supports a finding.
- Link previews and notifications: no primary source was read. They belong in the test of design line 6.
- No controlled study was found of what a refused person understands from "not found".
- Quebec law on personal information, and Inuit and Métis governance, were not researched.
