# Saying a rule, changing it, ending it

> A part of [`SPEC.md`](./SPEC.md). Drawn in `rule-lifecycle.smdf.json` and `a-rule-is-said.sqdf.json`. Proposed on 2026-12-25, nothing built.

## 1. Two ways to say it

**By voice, to a companion.** The person says it in the conversation where the case came up, in their words. The companion does not need a formula. It recognises a rule when the words reach beyond the case at hand: "always", "the files of this piece", "nobody", "from now on", "until". When it cannot tell if the person meant this case or every case like it, it takes it for this case, and says so.

**On a page.** `/me/sharing`, signed in as themself. It lists people. One person opens on one page: what they can do, what is asked first, what is kept, and what they received. The page `01-rules-for-one-guest-mockup.html` shows it.

Both write the same record. The page offers no kind of rule that the voice cannot say.

## 2. The read-back

Before a rule that opens something counts, the companion says what it understood. A read-back holds four things, in this order:

1. **The rule in one sentence:** who, which act, what, until when.
2. **What it opens today,** with a number and one example. It is computed by running the rule on what exists.
3. **The nearest thing it does not open.** This is where a misunderstanding shows.
4. **An older rule that will be stronger,** when there is one, and the question if that one changes.

> "The guest can copy the files of this piece to their computer, until you end it. Today that is 4 files, the score among them. The sound made from your voice stays, because you keep your voice. Is that right?"

The person answers in one of three ways: yes, a correction, or no. A correction is read back again. Silence is not a yes: the rule stays written, it opens nothing, and the page shows it as waiting.

## 3. When it starts to count

| the rule | it counts |
|---|---|
| holds something back (*ask me* or *keep*) | as soon as it is heard, before the read-back |
| opens something (*share*) | when the person confirmed the read-back, signed in as themself |

If the companion misheard a rule that holds back, the cost is a question. If it misheard a rule that opens, something is gone. So the first counts at once, and the second waits.

What the page or the companion checks on a yes:

- The account signed in is the one of the person who answers for the thing. On the companion page that is the login of the take or of the touch. A yes from any other account is kept as that person's words, and changes nothing.
- The yes answers the read-back that was given, by its number. A yes said later about something else does not confirm it.
- For copying, continuing and publishing, the yes is a touch, given after the read-back. For reading, a spoken yes is enough (Q1).

**An agent does not confirm.** No tool writes a confirmation, as no tool writes the standing permission to steer (jgwill/Miadi#1306). One thing is different here: an agent may work with a token that answers as its person. So a token alone is not enough. A confirmation is a touch on the companion page, or a take, that carries the person's own network login from their own device. The rule keeps which one. *As built,* when Miadi does not hold the login that the host's own person has on the network, the host's settings say who they are in Miadi (`MIADI_MIA_COMPANION_PERSON_ID`). It is read for the agreement of a ceremony and for the files of a card, and it names that one person only. The site's sign-in is a token in a cookie, so a touch on `/me/sharing` counts only when the network login comes with it. Without it, that page shows the rules and leads to the companion page for the yes. The agreement of a ceremony asks for the same touch (jgwill/Miadi#1440). A person who comes only by the public site has no network login. They can make a rule that holds something back, and until another proof exists they cannot confirm one that opens something. This stops an agent that acts by mistake or by zeal. It does not stop a program that controls the machine, and nothing in this specification does.

## 4. Someone else is in the conversation

- **A rule about a guest is not read back in front of them.** The companion says "I noted it, I will read it back to you", and does so in the conversation the person has alone with it, or on the page.
- **A guest who says a rule makes one about their own things,** with their own account. It never reaches what Guillaume answers for.
- **A guest who confirms in Guillaume's place confirms nothing** (N4). The companion says that it will ask Guillaume.

## 5. Changing a rule

The person says what changes, or edits it on the page. The rule keeps its id and gains a version. The new version is read back. Until it is confirmed, the stricter of the two counts.

## 6. Ending a rule

The person ends it by voice or on the page, and no read-back is needed. It also ends at its time, or when the ceremony it was made for closes. From then on, what it covered is asked about again.

What was already shared:

| the act | what ends | what stays |
|---|---|---|
| read | the next request is refused | what they remember, and any screen they kept |
| copy | no new copy | the copies they hold. The companion says how many, which ones and when, and offers to write a message that asks for them to be removed. It leaves on the person's yes |
| continue | no new file goes to them | what they made is theirs |
| publish | the page and the links the factory holds are closed | every copy made elsewhere |

This is for a rule. A person who stops an agreement of a ceremony stops for what comes after, and what was already given stays shared (`SPEC.md`, 5.8).

The companion says this before the person ends the rule, in one sentence: "It ends now. They have 3 files on their computer since Tuesday, and I cannot take those back."

## 7. Scenario

**Creative Advancement Scenario**: a rule is said once, in the middle of the work.

**User Intent**: work with a musician on a piece without answering for each file.

**Current Reality**: the agent asks for each file, or gives one that should have stayed.

**Natural Progression Steps**:
1. Guillaume says: "The files of this piece can go to their computer, but not the sounds made from my voice."
2. The companion writes two rules. The second counts at once.
3. When they are alone, the companion reads the first back, with what it opens today and what stays.
4. Guillaume touches yes. The four files can be copied from then on.
5. The next day a new page of the score is made. It goes to the musician's computer without a question, and the trace says under which rule.
6. A new sound is made from Guillaume's voice. The companion asks about that one.

**Achieved Outcome**: the work goes on with one question where there were six, and that question is about the thing Guillaume cares about.

**Supporting Features**: the read-back, the rule on a piece, the rule on a voice, `/me/sharing`.
