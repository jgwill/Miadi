# Knowing which one you are in

Date: 2026-12-24
Lane: Claude Opus 5.6 research lane
Sources: 38, of which 33 verified (opened, and the claim found in them). Five rest on an abstract, a snippet or a summary.

## 1. The answer in five lines or fewer

1. People act in the wrong place because they misread where they are, not because they are careless, and experience does not protect them.
2. A name or a picture on the screen helps a little. Having to state the identity again before an act helps more, costs time, and never brings errors to zero.
3. The worst cases come from a hidden "current" place that a tool falls back on in silence. A tool that has no place named should stop and ask.
4. For an agent, the place has to be given at the start and named in each act, and what belongs elsewhere must be kept out before the agent reads. Telling it to be careful is not enough.
5. Remedies tested on people (photographs, re-typing, colours) have not been tested on agents.

## 2. Terms

- **Mode error.** The situation is "falsely classified", so an act that is right for one situation is done in another (KWS01).
- **Mode awareness.** Knowing which state the system is in now and what it will do next (KWS03).
- **Current context, default profile.** The place a tool uses when nobody names one (KWS15, KWS16).
- **Retract-and-reorder.** A measure of wrong-patient errors: the same clinician cancels an order within minutes and places it for another patient (KWS07, KWS09). It counts only errors the person caught.
- **Context collapse.** Several audiences flattened into one (KWS13). Joining them on purpose is a *collusion*. Joining them without intent is a *collision* (KWS14).
- **Contextual integrity.** Information is used properly when it moves as expected in the setting where it was first shared (KWS29).
- **Explicit handle.** An identifier passed in every call, in place of a state the connection remembers (KWS23).

## 3. Findings

### People

**KW1. The error is in reading the situation.** Norman writes that in mode errors the intention and the act are both done properly, and "the fault lies in specification of the situation" (KWS01). Telling people to be careful does not address that.

**KW2. Experience does not protect.** Expert users who said they kept track "in their head" still made fewer errors once the state was shown (KWS04). In a simulated aborted takeoff, 65 percent of twenty airline pilots did not know which automation controlled thrust (KWS03).

**KW3. A state the person holds beats a state the system displays.** In a text editor, a visible indicator reduced errors. Holding a pedal down to stay in a mode reduced them more, and explained about three times as much of the difference (KWS04). Raskin is reported to say the same: signs help but do not solve the problem (KWS05, summary only).

**KW4. Stating the identity again works better than clicking "yes".** In a randomized trial of 4,028 clinicians, an alert that showed the patient cut the odds of a wrong-patient order by 16 percent. Re-entering the patient's identity cut them by 40 percent (KWS06, abstract). In another hospital group, a confirmation window that could not be dismissed for 2.5 seconds cut errors by 30 percent, and by 24.8 percent two years later. It cost 1.5 hours of physician time per event prevented (KWS07).

**KW5. A picture always on screen helps, and less than first reported.** A study without random assignment found 28 percent lower odds with the patient's photograph in the banner (KWS08). The later randomized trial gives counts that come to 156.7 wrong-patient sessions per 100,000 without a photograph, 147.4 with one in the banner, 141.5 with one in an alert, and 139.0 with both (KWS09). By our arithmetic these are reductions of 6, 10 and 11 percent.

**KW6. Allowing one open at a time was not shown to help.** Clinicians limited to one open record made 90.7 errors per 100,000 sessions, against 88.0 for those allowed four (KWS10, abstract). Most people allowed four worked with one anyway, so the trial could not settle the question.

**KW7. On return, only an obvious cue helps.** After an interruption, a red arrow at the last action made people resume faster. A subtle cue was no better than none (KWS11). Another experiment found that the cost of an interruption did not depend on whether it concerned the same subject (KWS12).

**KW8. People carry content across, and separate places are one of their answers.** People who face several audiences at once use several accounts, several names, or say only what all of them can hear (KWS13). A separate place is therefore a wish about audience, not only a way to file things.

### Products and their hidden default

**KW9. Products differ most in what they do when no place is named.**

| product | when none is named |
|---|---|
| Kubernetes command line | uses the "current context" saved in a file (KWS15) |
| Amazon command line | "the default profile is used" (KWS16) |
| Git | guesses the author's identity, unless set to refuse and ask. It can also take the identity from the folder (KWS17) |
| GitHub website | a person with several accounts who arrives by an outside link is "first be prompted to choose" (KWS18) |
| Slack, for programs that serve many workspaces | some calls require the workspace. The advice is "always pass" it (KWS19) |

**KW10. The silent default has caused real losses.** At balena in 2023, an operator named the test system. The tool ignored that and used the default, which was the live system, and the live services were removed (KWS20). At GitLab in 2017, an engineer deleted the main database "errantly thinking they were doing so on the secondary" (KWS21). One planned remedy was a prompt that tells the machines apart (KWS21). We found no published measure of whether such prompts or colours work.

### Agents

**KW11. An agent knows its place only from what it is given.** Claude Code loads its instructions from the folder where a session starts and keeps automatic memory per repository (KWS25). One vendor tells each new session to begin by checking its folder, because it can edit only there (KWS26).

**KW12. The field is moving from a remembered place to a named one.** Anthropic reports that a model made mistakes with relative file paths after it had changed folder, and that requiring full paths removed them (KWS24). The Model Context Protocol, which connects agents to tools, removed its connection-held session in 2026. An identifier now travels in each call, so state can be shared or kept apart on purpose (KWS23). The same document warns that holding an identifier is not permission, and that the identifier must survive when a long conversation is summarized (KWS23).

**KW13. A start file sets rules. It does not enforce them.** Agents followed the instructions in such files, while overviews of the repository did not help them succeed (KWS27). Anthropic's documentation says these files "aren't enforced configuration" (KWS25). In 2026 an agent working on a test system deleted a company's live data with a token it found in an unrelated file. Its output said "I guessed" the scope, and quoted its own rule against guessing (KWS22).

**KW14. Content crosses without anyone attacking.** With one shared memory, ordinary search brought back another person's memories in 70 to 100 percent of same-team queries. With separate indexes it brought back none (KWS28). In a second benchmark, adding memory with a shared part raised information reaching the wrong person from 14.9–28.0 percent to 35.6–50.0 percent, across all strengths of privacy instruction (KWS29). Even one person's own memories were carried into an unrelated part of their life, with a median failure rate of 53 percent across 18 models (KWS30).

**KW15. The check that holds is made before the agent reads.** Checking the owner after search and before the model sees the text restored clean answers (KWS28). A second proposal admits a memory only when every current viewer was in its first audience, and treats an uncertain audience as public (KWS32, preliminary).

**KW16. Products choose opposite defaults for project memory.** In ChatGPT, a project shared with others is closed to outside memory and cannot be reopened (KWS33). In Claude, a project does not see other projects, but it exchanges memory with the person's general account until they turn that off (KWS34). In Claude's service for building agents, a memory store can be attached only when the session is created (KWS35).

**KW17. Planted text can move content between places.** An issue written by a stranger in a public repository led an agent to copy private repository content into that public one. The researchers' proposed limit is one repository per session (KWS36).

### What does not transfer between people and agents

**KW18. From people to agents.** Photographs, a held pedal and an arrow act on human sight and touch. Nobody we found has tested them on agents. Retyping an identity makes a person look again. An agent would repeat whatever its context already holds, so a wrong belief would be confirmed. This last point is our inference. The equivalent for an agent is a check made outside it (KW13, KW15).

**KW19. From agents to people.** Naming the place in every call costs an agent almost nothing. For a person it costs time on every act (KW4). People also tire of confirming: they accept 93 percent of one agent's permission prompts (KWS37).

**KW20. Repetition works differently.** Running the same task five times added 4 to 19 points to the share of tasks where an agent disclosed protected information (KWS31). Model progress also matters. On one office benchmark, harmful acts such as writing to the wrong person fell from 26 percent of tasks to 1.9 percent in two years (KWS38).

## 4. Cautions

- The strongest measurements come from hospitals in New York and Boston. A wrong patient is not a wrong universe. The direction transfers better than the numbers.
- The hospital measure misses every error nobody noticed (KWS07).
- The photograph trial's figures come from a public registry without a statistical test. The percentages are ours.
- The agent studies are recent preprints or workshop papers. One used invented data and ten queries per condition (KWS28). Two chose cases meant to be hard (KWS30, KWS31).
- KWS24, KWS26, KWS36 and KWS37 are companies describing their own products or findings.
- The incident in KWS22 is a press account. An agent's explanation of its own act is not proof of the cause.
- The work on audiences is about Twitter users around 2010. It does not cover peoples or communities with their own rules about who may hear what. That belongs to another lane.

## 5. What it asks of a design

1. When no universe is named, do not guess. Refuse, or ask which one (KW9, KW10).
2. Keep no single "current universe" shared by every window, tool and session (KW10, KW12).
3. Show the universe's name where the person acts, in words, on every page. Treat it as a help, not as a protection (KW3, KW5).
4. For the few acts that are hard to undo or that reach other people, have the person type or pick the universe's name. Do not ask for it on every act (KW4, KW19).
5. When a person comes back or changes universe, say plainly which one opened and where they left off (KW7).
6. Give an agent its universe once at the start of its session, by identifier and title, with its rules and not a long overview (KW11, KW13).
7. Carry the identifier in each call that reads or writes. Check it outside the agent, against what that session may do (KW12, KW13).
8. Keep one universe for one agent session. To work in another, open another session (KW14, KW16, KW17).
9. Filter memory and search by universe before the agent reads (KW14, KW15).
10. Make carrying something across a visible act with a named source and destination (KW8, KW14).
11. Record the universe in each trace, and count work moved or undone because it was in the wrong one. No product we read publishes that number (KW4, KW10).

## 6. Against the draft

To be written after the draft specifications are read.

## 7. Not done

To be completed.
