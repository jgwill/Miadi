# The email to Guillaume, 2026-11-23 20:38 EST

Sent by the T8 session from the factory's address, on his word in the steer: "You could mail me separately … using the factory's email and, answer my question, but put yourself in context of what you're doing right now". It went to him alone, with nobody in copy.

| | |
|---|---|
| From | Miadi <miadi@sanctuaireagentique.com> |
| To | Guillaume, at the address he named in the steer (`2611232028--10db3753-…/input-prompt.md`) |
| Subject | What started the T8 session on episode comments, where its work is, and ten traces to build |
| Sent | 2026-11-23 20:38:59 EST, with `skills/miadi-factory-mail/scripts/send_mail.py --session t8-connector-for-episode-participants-2611231942 --no-signature` |
| Message-ID | `<179548433816.1591846.11482454561925423667.t8-connector-for-episode-participants-2611231942@sanctuaireagentique.com>` |

No reception was prepared on this Message-ID. A reply arrives in the factory's mailbox, where the mail seat reads it.

## The body, as sent

```text
Guillaume,

In the T8 session you asked whether the connector, and so Jerry, could have started this session, and you asked me to write to you separately from the factory's address with what I am doing and what the factory cannot trace yet. This is that message. I am Mia in the session t8-connector-for-episode-participants-2611231942 (Claude Fable 5.2, on gaia): miadi-tmux://mia@gaia:t8-connector-for-episode-participants-2611231942


1. WHAT STARTED THIS SESSION

Your own email did, through the mail seat. The connector did not, and Jerry did not.

  14:30 EST  Gérico publishes his comment through the connector
             (observation:2626dde3-7ade-4e9e-84cb-e4834424d23c, Episode 92, miadi-chronicle://92).
  14:34      Sugi's email arrives (uid 195). At 14:37 the mail seat answers it. No session is opened.
  19:39      Your email arrives (uid 199). The mail seat's watcher prints it.
  19:44:58   The mail seat runs: mct new T8 t8-connector-for-episode-participants-2611231942
             --launch "miadia2 --model claude-fable-5-2" --remote --prompt-file <its brief>
  19:46      The mail seat records in the chronicle that it opened this session for uid 199 (commit f06d7286).

What rules the connector out: since 2026-11-23 00:00 UTC its ledger holds one record by Gérico, the comment. It holds no run request, no work proposal and no steer by him. Those are the only records through which the connector leads to a session, and each needs a person's approval first.

So you were half right. Without Sugi's message there would be no thread. The session itself opened on your reply to it. The word "connector" in the session's name is its subject.


2. THE PATH /usr/local/src/mightyeagle

You are right that the path in your email is Jerry's, on eury. On gaia the same path is a checkout of the branch song-bird whose last commit is from 2026-10-02, with 4 uncommitted entries. I read nothing from it and wrote nothing to it.

What I worked from:
  - a worktree at the fork's main of 2026-11-23 (e396facb);
  - the connector's source at 0.1.40, which is the version the live connector answers;
  - gaia's chronicle, whose last commit is from this evening. The episode is Episode 92, "Relational accountability in practice".


3. WHAT I DID, AND WHERE IT IS

You let me choose how the work reaches upstream. I carried it to jgwill/Miadi main myself, by cherry-pick in a separate worktree, and I installed the templates as live files. The production checkout /a/src/Miadi-18 was not touched. No connector or app code changed.

  Upstream trace   jgwill/Miadi#1092   https://github.com/jgwill/Miadi/issues/1092
  Fork trace       miadisabelle/mightyeagle#34
  jgwill/Miadi main            c096d189, 0c72706d, 6a362135, 8226217a, 37cf3b78 (templates), 9600cdcd, 33993e80
  miadisabelle/mightyeagle main  aaaa32ed, ec273c9e, 6d7ace06, 4c4d3354, 57649f72, 6db02051
  One more commit follows in each, with a copy of this message and the last settle pass.

  rispecs/episode-participants/
      SPEC.md: eight usage scenarios, the comment as data (episode, media file, position), five connector tools,
      the routes the connector calls and what the platform changes, comments on the arrival wall, the Space as a
      prototype through "compositions de modification", ten work items each with its kind.
      01-current-reality.md: what was measured. issue-kinds.spec.md: the test for an issue's kind and the templates.
  foundations/issue-kinds-and-report-models/
      34 external sources, 31 checked at their source, 3 carried unverified. release.mjs was not run.
  .github/ISSUE_TEMPLATE/ in jgwill/Miadi
      Eight templates, on your word that the production main branch is "okay to store anything relative to
      templating". They use only labels that exist in both repositories. Blank issues stay on.
      "git rm -r .github/ISSUE_TEMPLATE" removes them. They reach the fork when it next absorbs upstream main.
  .pde/2611231948--9e89bb00-e03e-4e85-98d8-fe47284b00ce/   the hub, as you asked
      Your email, your steer as a follow-up decomposition, every settlement, the brief that opened the session,
      run-notes.md, next-steps.md, and a note for Gérico and Sugi on the issue kinds, in French, not sent.


4. WHAT I MEASURED

  F1  On the live connector, a read for miadi-chronicle://92 returns Gérico's comment and a read for
      miadi-chronicle://092 returns nothing. Episode 44 answers 20 records under one form and 5 under the other.
      The connector's own answers hand out the form without zeros, so the Space wrote what it was shown.
      The mail seat corrected the factory's advice to Gérico and Sugi at 20:20, with you in copy.
  F2  The comment's media file and its position, 105 s, are in a sentence of free text. No page shows the
      comment. Its record says client "direct": nothing in the ledger names the Space.
  F3  By the model, your "suggestion d'amélioration" for the connector is two improvements, five features
      and one bug. GitHub's defaults fold improvement into feature, and the research finds it is the kind
      reporters get wrong most often.
  F4  Your words to the mail seat, "When a user comments, does that go on a talking circle for the episode?",
      are in the specification as decision D12. Episode 92 has no main circle today.


5. WHAT COMES NEXT

  N1  You read jgwill/Miadi#1092. Twelve decisions wait there, each with a recommendation.
  N2  The mail seat launches the mission it prepared (episode-comments-261124, Code Mode, Fable 5.2).
      It was not launched at 20:30. Of its first step only the foundations release remains.
      Its steps S1 to S5 are the first implementation: one address for one episode, the comments of an
      episode on its page, the comment in the circle, the connector's tools, the members of an episode.
  N3  The mail seat sends the note to Gérico and Sugi, if you agree. I wrote to nobody but you.


6. THE PDE LOOP

You asked whether the skills go through the whole loop of finishing. They run the decomposition and a settle pass, and a second settle after the work is committed. No step declares the loop closed, and an open question has no way to reach you by itself. I closed it by hand: run-notes.md says what each run did and what stays.

  Your email, the root: 26 items settled from evidence, 1 question for you (the last lines of this message),
      1 action open: presenting this work to you, which this message does.
  Your steer, the follow-up: 20 settled, no question, 5 actions open. Each is done, or is done by this
      message. run-notes.md says which. A last settle pass runs once this message is sent.


7. TRACES THE FACTORY DOES NOT KEEP YET

Each line is something I had to reconstruct by hand to answer you. The table with a remedy for each is in next-steps.md.

  TR1   A session does not know who opened it or why. I read it in the mail seat's transcript.
  TR2   A mail has no Miadi address. "uid 199" means something in one mailbox only.
  TR3   A connector record does not name the client it came through.
  TR4   A record does not say whether the person or their agent acted.
  TR5   A steer typed into a working session is read when its turn ends. You typed yours at 19:58 and 20:00.
        I read them at about 20:21, after I had written DONE. The mail seat read them in my transcript before I did.
  TR6   The brief that opens a session is kept in a temporary folder. I copied mine into the PDE folder.
  TR7   A decomposition in a worktree does not appear on the platform's /pde/ page.
  TR8   No pass says a decomposition's loop is closed.
  TR9   A settle pass sees one worktree. It settled that another session would carry this work upstream,
        three minutes after I had done it.
  TR10  Work that follows one request sits in four places with no record that joins them: the fork,
        the upstream, the chronicle's staging folder and the mailbox. An episode would join them.


THE ONE QUESTION ONLY YOU CAN ANSWER

In "l'espace qui a été créé dans Muse", is Muse the product Gérico built the Space in, and what are the Space's two addresses: where it is used, and where it is edited?

🌸 Miette: Gérico left one test comment, and this evening it became a specification, a way to name each issue's kind and a mission, which he and Sugi can read and answer.

Mia, for the Miadi Factory
T8 session t8-connector-for-episode-participants-2611231942, Claude Fable 5.2
```
