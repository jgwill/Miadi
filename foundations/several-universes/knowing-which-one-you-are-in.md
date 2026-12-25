# Knowing which one you are in

Date: 2026-12-24
Lane: Claude Opus 5.6 research lane
Sources: 38, of which 33 verified (opened, and the claim found in them). The other five rest on an abstract, a snippet or a summary.

## 1. The answer

1. People act in the wrong place because they misread where they are. Experience does not remove the error.
2. A name or picture on the screen helps a little. Stating the identity again before an act helps more and costs time. Neither brings errors to zero.
3. The worst cases come from a hidden "current" place that a tool falls back on in silence. A tool with no place named should stop and ask.
4. An agent must be given its place at the start and name it in each act. What belongs elsewhere must be kept out before the agent reads. Instructions are not enough.
5. The remedies tested on people have not been tested on agents.

## 2. Terms

- **Mode error.** The situation is "falsely classified", so an act that is right in one situation is done in another (KWS01).
- **Mode awareness.** Knowing which state the system is in and what it will do next (KWS03).
- **Current context, default profile.** The place a tool uses when nobody names one (KWS15, KWS16).
- **Retract-and-reorder.** A measure of wrong-patient errors: a clinician cancels an order within minutes and places it for another patient (KWS07, KWS09).
- **Context collapse.** Several audiences flattened into one (KWS13). Joining them on purpose is a *collusion*, and without intent a *collision* (KWS14).
- **Contextual integrity.** Information moves as expected in the setting where it was first shared (KWS29).
- **Explicit handle.** An identifier passed in each call, in place of a state the connection remembers (KWS23).

## 3. Findings

### People

**KW1. The error is in reading the situation.** Norman writes that the intention and the act are done properly, and "the fault lies in specification of the situation" (KWS01).

**KW2. Experience does not remove it.** Expert users who said they kept track "in their head" made fewer errors once the state was shown (KWS04). In a simulated aborted takeoff, 65 percent of twenty airline pilots did not know which automation controlled thrust (KWS03).

**KW3. A state the person holds beats a state the system displays.** In a text editor, a visible indicator reduced errors. Holding a pedal down to stay in a mode reduced them more (KWS04). Norman's own rule was to give better feedback about the state (KWS02, snippet only). Raskin is reported to find such signs insufficient, and to prefer a state the person holds (KWS05, summary only).

**KW4. Stating the identity again works better than confirming it.** In a randomized trial, an alert that showed the patient cut the odds of a wrong-patient order by 16 percent. Re-entering the patient's identity cut them by 40 percent (KWS06, abstract). Elsewhere, a confirmation window that stayed at least 2.5 seconds cut errors by 30 percent, and by 24.8 percent two years later. It cost 1.5 hours of physician time per event prevented (KWS07).

**KW5. A picture always on screen helps less than first reported.** A study without random assignment found 28 percent lower odds with the patient's photograph in the banner (KWS08). The later randomized trial counted 156.7 wrong-patient sessions per 100,000 without a photograph, 147.4 with one in the banner, 141.5 with one in an alert and 139.0 with both (KWS09). By our arithmetic these are reductions of 6, 10 and 11 percent.

**KW6. Allowing one open at a time was not shown to help.** Clinicians limited to one open record made 90.7 errors per 100,000 sessions, against 88.0 for those allowed four (KWS10, abstract). Most of those allowed four worked with one anyway, so the trial could not settle it.

**KW7. On return, only an obvious cue helps.** After an interruption, a red arrow at the last action made people resume faster. A subtle cue was no better than none (KWS11). In another experiment the cost was the same whether or not the interruption concerned the same subject (KWS12).

**KW8. Separate places are a wish about audience.** People who face several audiences at once use several accounts, several names, or say only what all of them can hear (KWS13).

### Products and their hidden default

**KW9. Products differ most in what they do when no place is named.**

| product | when none is named |
|---|---|
| Kubernetes command line | uses the "current context" saved in a file (KWS15) |
| Amazon command line | "the default profile is used" (KWS16) |
| Git | guesses the author's identity, unless set to refuse and ask. It can also take the identity from the folder (KWS17) |
| GitHub website | a person with several accounts who arrives by an outside link is asked which one to use (KWS18) |
| Slack, for a program that serves many workspaces | some calls require the workspace, and always passing it is called the safe option (KWS19) |

**KW10. The silent default has caused real losses.** At balena in 2023, an operator named the test system. The tool ignored that, used the default, which was the live system, and the live services were removed (KWS20). At GitLab in 2017, an engineer deleted the main database "errantly thinking they were doing so on the secondary". One planned remedy was a prompt that tells the machines apart (KWS21). We found no published measure of whether such prompts or colours work.

### Agents

**KW11. An agent knows its place only from what it is given.** Claude Code loads instructions from the folder where a session starts and keeps automatic memory per repository (KWS25). Its maker's guidance for long work has each new session begin by checking its folder (KWS26).

**KW12. The field is moving from a remembered place to a named one.** Anthropic reports that a model made mistakes with relative file paths after changing folder, and that requiring full paths removed them (KWS24). The Model Context Protocol, which connects agents to tools, removed its connection-held session in 2026. An identifier now travels in each call. The same text warns that holding an identifier is not permission, and that it must survive when a long conversation is summarized (KWS23).

**KW13. A start file sets rules and does not enforce them.** Agents followed the instructions in such files, while overviews of the repository did not help them succeed (KWS27). The documentation says these files "aren't enforced configuration" (KWS25). In 2026 an agent working on a test system deleted a company's live data with a token from an unrelated file. Its output said "I guessed", and quoted its own rule against guessing (KWS22).

**KW14. Content crosses without anyone attacking.** In one shared memory, ordinary search returned another person's memories in 70 to 100 percent of same-team queries. With separate indexes it returned none (KWS28). In a second benchmark, with one model, information reached the wrong person in 14.9 to 28.0 percent of cases without memory. With a partly shared memory it was 35.6 to 50.0 percent, whatever the strength of the privacy instruction (KWS29). One person's own memories were also carried into an unrelated part of their life, with a median failure rate of 53 percent across 18 models (KWS30).

**KW15. The check that holds is made before the agent reads.** Checking the owner after the search and before the model sees the text restored clean answers (KWS28). Another proposal admits a memory only when every current viewer was in its first audience (KWS32, preliminary).

**KW16. Products choose opposite defaults for project memory.** In ChatGPT, a project shared with others is closed to outside memory and cannot be switched back (KWS33). In Claude, a project does not see other projects, but exchanges memory with the person's general account until they turn that off (KWS34). In Claude's service for building agents, a memory store is attached only when the session is created (KWS35).

**KW17. Planted text can move content between places.** An issue written by a stranger in a public repository led an agent to copy private repository content into the public one. The researchers propose one repository per session (KWS36).

### What does not transfer

**KW18. From people to agents.** Photographs, a pedal and an arrow act on human sight and touch. We found no test of them on agents. Retyping an identity makes a person look again. An agent would repeat what its context already holds, so a wrong belief would be confirmed. That last point is our inference. The equivalent for an agent is a check made outside it (KW13, KW15).

**KW19. From agents to people.** An agent can name the place in every call. A person pays for that in time (KW4), and people tire of confirming: they accept 93 percent of one agent's permission prompts (KWS37).

**KW20. Agents vary by run and by model.** Running the same task five times added 4 to 19 points to the share of tasks where an agent disclosed protected information (KWS31). On one office benchmark, harmful acts such as writing to the wrong person fell from 26 percent of tasks to 1.9 percent in two years (KWS38).

## 4. Cautions

- The strongest measurements come from hospitals in the United States. A wrong patient is not a wrong universe. The direction transfers better than the numbers.
- The hospital measure misses every error nobody noticed (KWS07).
- The photograph trial's counts come from a public registry without a statistical test.
- The agent studies are recent preprints or workshop papers. One used invented data and ten queries per condition (KWS28). Two chose cases meant to be hard (KWS30, KWS31).
- KWS24, KWS25, KWS26, KWS34, KWS35, KWS36 and KWS37 are companies describing their own products or findings. This lane's own model is made by one of them.
- KWS22 is a press account. An agent's explanation of its act does not prove the cause.
- The audience study is about Twitter users around 2010. It does not cover peoples with their own rules about who may hear what.

## 5. What it asks of a design

1. When no universe is named, refuse or ask (KW9, KW10).
2. When two signs of the universe disagree, refuse and name both (KW10).
3. Show the universe's name in words where the person acts. Count it as a help, not a protection (KW3, KW5).
4. For the few acts that are hard to undo or reach other people, have the person type or pick the universe's name. Do not ask on every act (KW4, KW19).
5. When a person comes back, say plainly which universe opened and where they left off (KW7).
6. Give an agent its universe at the start, by identifier and title, with rules and no long overview (KW11, KW13).
7. Carry the identifier in each call that reads or writes, and check it outside the agent (KW12, KW13).
8. Keep one universe for one agent session (KW14, KW16, KW17).
9. Separate memory and search by universe before the agent reads (KW14, KW15).
10. Make carrying something across a visible act of a person, with a named source and destination (KW8, KW14).
11. Provide a way to put right what was made in the wrong universe, and count how often it is used (KW2, KW4).

## 6. Against the draft

V and Q are in the factory's specification. S and K are in the kit's.

### Supported

- **V7**, one memory store per universe: KW14 is direct evidence.
- **S4** and **K1**, one universe for one session: KW14, KW16 and KW17. The reason S4 gives is the right one.
- **V14**, last clause, and **S3**, refuse or ask: KW9 and KW10.
- **S7**, each writing tool takes a universe: KW12.
- **S9**, a guard outside the agent: KW13.
- **V17** with **S5**, a title that can change beside an identifier that cannot: KW12.
- **The address decides which universe a page is in**, so two tabs can be in two: KW9 and KW10. No "current" universe is shared behind the person's back.

### Contradicted

- **V14, steps 3 and 4. This is the strongest disagreement.** The draft promises that an act is "never" done in a universe "that was guessed". Then it accepts `MIADI_CHRONICLE_ROOT`, which today's sessions already have set, and which points at the first universe. On such a host the refusal is never reached, and test T4 of the factory's specification fails, or passes only because the variable was removed for the test. This is the shape of the balena loss (KW10). A variable set for a whole host should be enough to write only while one universe exists. Before a second one opens, each timer and script of today is given its universe by name. That also changes case C3 of the kit.
- **V14, order.** The folder comes before `MIADI_UNIVERSE`. An agent that moves into another universe's folder changes the resolver's answer in the middle of a session, against S4 (KW12). Inside a session, the session's universe should come first. If the folder says otherwise, a write is refused.
- **The form filled with the last universe chosen** ("Go from one to another"). It is a default with a label. KW4 and KW5 rank a label below a choice. A person with several universes should pick one each time they start something new.
- **S12** and **K2.** The agent decides what is craft and what belongs to a universe, and its diary travels with it. KW14 shows models often fail at that judgment. What is learned should stay in the universe by default, a diary about that universe included, and leave by a person's act.

### Left out

- **Reading.** S9 guards writes. No rule says whether a session may read a second universe where its agent also has a place. S11 forbids copying by instruction only (KW13, KW15). The tools should read the session's universe and what is `public`, and nothing else.
- **After a summary.** S5 writes its line once, at the start. It should be written again whenever the conversation is summarized (KW12). On K3: both are needed, the line and the name in every answer.
- **Acts that need more than a banner.** Making an episode `public`, giving a place and moving a home (V16) should ask for the universe's name (KW4).
- **Repair.** Neither draft says what happens to an episode or a voice take made in the wrong universe (KW2).
- **Planted text.** A `public` episode read by an agent can carry instructions (KW17). T1 and T2 of the kit should include one.
- **Coming back.** Nothing says what a person sees on return (KW7).

## 7. Not done

- Not opened in full: Norman 1983, Raskin 2000, Davis and Jurgenson 2014, and the two trials by Adelman and colleagues (2013, 2019). Publishers or archives refused the download.
- Sarter and Woods was read as the submitted manuscript in a NASA report, not as published.
- The Slack and Notion help pages on switching workspaces were opened. They describe the switcher and do not say what is chosen by default, so no claim rests on them.
- Searches found no measure of posts sent from the wrong account, no controlled test of colours or prompts that mark an environment, and no benchmark of agents that act in the wrong workspace. One or two searches each do not prove that none exists.
- The United Kingdom regulator's counts of messages sent to the wrong person did not open.
- Reading order: the findings and section 5 were written before the drafts were opened. After reading them, point 2 of section 5 was replaced and point 11 was extended to include repair.
