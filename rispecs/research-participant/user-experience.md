# What it is like to work with an outside research assistant in Miadi

A plain-language reading of this folder: the user experience export of the RISE method. It is for the people who will work with the assistant, not for the people who build it. The technical rules are in [`SPEC.md`](./SPEC.md) and the files beside it.

**Where this stands:** written 2026-11-12. The work is built and tested, and it does not run yet (see [Today](#today)).

## In one paragraph

You keep working in Perplexity, the way you already do. Perplexity is connected to Miadi under a name of its own. It does not use yours, and you answer for it. When you open a conversation, it can see where the inquiries you gave it stand: the open questions, the decisions waiting for someone, what others added since last time. As you talk, it can note a correction or a finding in the right place. When it has produced something, it hands the result to Miadi and gets a receipt that proves what was handed over. Tomorrow, in a new conversation, you start from where you were.

## Who is who

- **You**, the person working in Perplexity.
- **The assistant**: Perplexity, connected to Miadi. Miadi gives it its own place in the community, called a seat. A seat is an identity, not a person: its own name, its own key, and one person who answers for it. Its name today is "Research Participant". That name is under discussion, because in research a participant is a person the research is about.
- **The person who answers for it.** When it is your assistant, that is you. You can see what it holds and switch it off, but you do not get its access and it does not get yours.

If several people each want to work with their own Perplexity, each gets their own seat, and each answers for their own. Otherwise everything one person's assistant writes would say it was done on another person's behalf.

## Before and after

| before | after |
|---|---|
| To let Perplexity into Miadi, you gave it your own key, and it could do everything you can do. | It has a key of its own that opens only what it was given. Your key stays yours. |
| Every conversation started from nothing, and you explained the context again. | It opens on the inquiry you gave it: what is being asked, what is open, what is waiting for a decision, what changed since your last visit. |
| A correction you made in passing was lost unless someone wrote it up. | It is saved as you say it, in the inquiry it belongs to, and it says who said it. |
| A result was a file in the chat that you downloaded and carried over by hand. | It hands the result to Miadi, and the receipt proves it arrived intact. Your agents can pick it up and check it. |
| Continuing the next day depended on the chat remembering. | Continuing reads what Miadi holds, even in a new conversation or with a different assistant. |
| Stopping it meant cancelling your own key, everywhere. | You switch off that one connection, and nothing else changes. |
| You could not tell, later, whether a line came from you, from a source, or from the assistant's reading. | Each record says which it is: what a source said, what a person said of their own experience, or how the assistant read it. |

## A day with it

**Morning.** You open Perplexity and ask: "Where does the inquiry on research-creation stand?" Perplexity asks Miadi and answers from what is there: three open questions, one proposal waiting for your decision, two notes Mia added yesterday. It tells you it can see nothing outside the inquiries it was given, and how many records it left out.

**Working.** You discuss a passage of Wilson. You correct its reading: "No, the circle reviewed the chapter after it was drafted." It saves your correction as yours, beside the reading it corrects. Neither is erased. It searches the web and academic sources. Miadi does not see those searches. Perplexity reports what it used, and the record says that this part was reported, not seen.

**A result.** You ask for a two-page synthesis. Perplexity writes it and hands it to Miadi with its sources, its limits and its open questions. Miadi answers with a receipt: the file, its size and its fingerprint. Nothing is published, committed or sent to anyone.

**A proposal.** It suggests a follow-up task for one of your agents. That stays a proposal until you decide. It cannot approve its own work.

**Next day.** You open a new conversation: "Pick up where we left off." It reads its own notes from yesterday: what was open, the next step it wrote down, the question still unanswered. You continue.

**At any time.** On your page in Miadi (`/me`) you see your assistant, which inquiries it may read and until when, and when it last worked. One press switches off a connection.

## How you talk to it

You talk to it in your own words. These are examples of what each kind of request does.

| you say | what happens |
|---|---|
| "Where does this inquiry stand?" | It reads the inquiry's open questions, decisions waiting, recent notes and what changed since your last visit |
| "We are starting on X." | It opens a piece of work, with your request kept apart from its interpretation of it |
| "Note that…" / "That's not right, it's…" | It saves a finding or a correction in the inquiry, labelled as yours or as its own reading |
| "Put this together and hand it in." | It delivers the result to Miadi and shows you the receipt |
| "Propose that an agent does Y." | It records a proposal for a person to decide |
| "Pick up where we left off." | It reads its last notes and the open branches it left |

## What it knows, and what it does not

Being connected does not mean it sees everything in Miadi. On purpose, it sees only the inquiries, episodes or reviews its key was given, and what has been recorded about them: questions, decisions, notes, results. It does not see other episodes, the agents' sessions, people's private material or the rest of the production. When something exists that it may not see, it says that something was left out and how much, never what.

It cannot publish, commit, push, open issues, steer an agent, approve anything, or decide consent for someone. It does not act between conversations: it works only while you talk with it.

Miadi sees what it does through the connection: what it read, what it recorded, what it handed in. Miadi does not see Perplexity's own searches or the conversation itself. What the assistant reports of them is marked as reported.

## What still takes a person

- Deciding a proposal.
- Moving a delivered result into an episode, onto the shared shelf, or into a repository. Today a result stays in private storage with its receipt until a person takes it further.
- Choosing what the assistant may read, and for how long.
- Deciding how people's words are represented. The records help with that, and they do not settle it.

## Today

On 2026-11-12, none of this runs. The work is written and tested on a branch and waits to be put in place. Four steps come first:

1. Install the new version.
2. Give Miadi and the connector a shared key.
3. Create the assistant's seat and say which inquiries it may read.
4. Connect Perplexity.

One unknown remains: whether Perplexity's way of signing in matches what Miadi expects. That will show at the first try.

## The work so far, in plain words

Each line is a step you can find on GitHub, read as what it changed for a person.

| when | step | what it means for a person |
|---|---|---|
| 11-08 | Iggy's message `D4715B2D…` and the [Perplexity conversation](https://www.perplexity.ai/search/40bbbaa0-a006-4985-a07d-142d6716c79a) | Perplexity was asked how it could take part, and wrote a proposal |
| 11-08 | jgwill/Miadi#975, the foundations packet (`eb57f25b`) | The proposal was kept, checked against the code and the standards, and made findable |
| 11-08 | jgwill/Miadi#976, the first specifications (`1ffdc705`) | What should exist was written down, and the work was opened for someone to build |
| 11-11 | Miadi's side (`6a63f361`) | Miadi can hold an assistant under its own name, with a person answering for it, and that person can switch it off |
| 11-11 | The connector (`05dd09ce`) | The door Perplexity uses lets it see only what it was given, and hands results back with a proof |
| 11-11 | Status written (`b0e74222`) | What is done and what is not is said plainly |
| 11-12 | Copilot's review answered (`83d1ae73`) | The rules can be read as one system: who may do what, and what happens when something is switched off |
| 11-12 | Brought up to date (`58ee0a86`) | The work sits on top of everyone else's latest work and still passes its tests |
| 11-12 | Words checked (`afbba531`) | We noticed that "participant", "seat" and "audience" already mean other things, before using them with people |
| 11-12 | miadisabelle/chronicle-sessions#127 | The Chronicle knows this work exists, before any episode holds it |
| 11-12 | An email to Iggy | Tomorrow's context was asked for, so the work continues from the session |
| 11-12 | miadisabelle/mightyeagle#22 | The people joining tomorrow can read it and comment |
| 11-12 | This page | Someone who does not read code can see what it would be like |
