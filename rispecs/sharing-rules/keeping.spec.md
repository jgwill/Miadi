# Where a private conversation is kept

> A part of [`SPEC.md`](./SPEC.md). Drawn in `a-part-goes-to-an-episode.sqdf.json`. Guillaume gave the direction on 2026-12-25: a private conversation happens in the person's own circle, and its words are kept in that person's home. The details below are proposed. Nothing is built, and what is recorded today is not moved.

## 1. Two places, and no third

| the conversation | what it belongs to | where its words are kept |
|---|---|---|
| **in an episode** | the episode and its circle | the episode's folder, as today. A seat opens it (jgwill/Miadi#1427) |
| **private** | the person, in a ceremony of their own circle | the person's home, on the host where the factory runs |

There is no store of private conversations beside the Chronicle. A companion does not need an episode: the person's own circle is enough to talk with one.

The person knows which one they are in before the first word. The page says it in one line: "In this episode. Its circle reads it", or "In your own circle. Kept in your home".

*What exists:* a person's own circle and its first ceremony open on their first visit to `/me` (jgwill/Miadi#1231, jgwill/Miadi#1166). A companion's conversation can be held in an episode or about a composition, and not yet in a ceremony of one's own circle.

## 2. On disk

```
~/.miadi/ceremonies/<ceremony>/companion/<conversation>/
    conversation.json     who talks with which companion
    p<n>.jsonl            what was said and answered
    captures/<take>/      each take: its recording and its words
```

- It has the shape a conversation has in an episode, so the same code reads both.
- The folder opens to that account only. It is in no Git repository, and nothing commits it.
- On the medicine wheel there is the ceremony, in the person's own circle, with who is seated. It carries no title taken from the words, no summary and no quote. The factory's other records hold nothing of it.

**The words are also written where the companion works.** An agent's session keeps its own record, and a host may keep more: what its hooks capture, a memory, a ledger. For a private conversation each of these stays in the same home, or is not written. This ties the place to the account of Q4: *the companion of a private conversation runs in the person's own account*. When they choose another account, its records hold the words too, and the page says so before it starts.

**What leaves the host.** The words go to the provider of the model that answers, and to the service that writes down the voice when that is not done on the host. The page says so once.

## 3. Who can read it

| who | what they can open |
|---|---|
| the person | all of it, signed in as themself |
| the companion of that conversation | all of it, while it works there |
| any other agent that works in the same account | all of it. A person with two accounts on the host keeps private conversations in the one where no other agent works |
| a person they seat in that ceremony | what the page shows them, from their hour on. Not the folder |
| the role of administrator in Miadi | nothing |
| another account of the host, with no right to become administrator | nothing |
| **an account that can become administrator of the host** | **all of it** |

The last line is said plainly, on the page too. A home is not closed to whoever administers the machine, and no rule of this specification changes that. An agent counts, when the account it works in has that right. Encrypting the folder would not change it, because the key is on the host while the companion works.

So, before the first private conversation is kept on a host:

1. The accounts that can become administrator are read from the host itself, and not from a list that someone wrote.
2. The page names them to the person: "These accounts can open what you say here".
3. The person starts, or does not. The shorter that list is, the more the word *private* is true. Shortening it is a change to the host, decided apart from this specification.

**The page.** Another account cannot open the home, so the site cannot show the conversation by itself. The companion page runs in the person's own account and answers to them. The site's `/me` leads to it. A small record already says which account answers a conversation (jgwill/miadi-orchestration-kit#291). For a private one it holds the ceremony's id and the account, and nothing else.

## 4. Its backup

*Measured:* the factory's daily archive holds the Chronicle, the repositories and the host's settings. It holds no home. A private conversation has no second copy until this exists.

- The person's own account makes the backup, each day.
- It is encrypted before it leaves the home, with a key in two halves. The half that closes stays on the host. The half that opens is with the person, off the host. Whoever holds the archive, the factory included, cannot read it.
- If the person loses their half, the backup cannot be opened. They are told so when they receive it.
- It is kept beside the factory's archives and for as long: seven daily copies here, four weekly ones away.
- What the person deletes is gone from their home at once, and from the last backup about a month later.
- It is called a backup after one restore was tried.
- The person can say no to it. The page then says that there is one copy.

## 5. A person with no account on the host

No private conversation is kept for them here. The page says so before they speak, and offers what is true:

- to speak in an episode where they have a seat. That conversation belongs to its circle, and the page says who reads it.
- to ask an administrator for an account on the host.

Their words are never put in someone else's home, or in an episode, while they wait for one.

When they are a guest in a conversation of Guillaume's own circle, it is Guillaume's conversation and is kept in Guillaume's home. They are told so on arrival. They still answer for what they said and for their voice (`SPEC.md`, 5.3).

## 6. Taking a part of it into an episode

It is a copy, and the person makes it.

1. **They choose the part:** from one take to another, or some lines. The companion can say that a passage would serve the episode. It copies nothing by itself.
2. **The page shows exactly what would go,** their words and the companion's apart, and who would read it: the circle's people by name, and each host that holds a copy of the Chronicle.
3. **They can take lines out.** A cut is marked as a cut, and does not say what was there.
4. **If someone else speaks in it,** that person is asked too.
5. **They touch yes.** The page has said before that a copy in the Chronicle cannot be taken back from every host.
6. **It is written in the ceremony they chose in that episode,** with "brought by" their name and the date. It does not say from which conversation, because that would tell of it. Their own conversation keeps a note of what left and when.

Only words go. A recording goes when the person chooses it, by its own yes. From then on that part belongs to the episode and its circle, and the rest stays where it was.

## 7. Scenario

**Creative Advancement Scenario**: an idea found alone becomes part of an episode.

**User Intent**: think aloud with a companion, and share what comes of it when it is ready.

**Current Reality**: a conversation with a companion needs an episode, so a first thought is written where the circle reads it and where every copy of the Chronicle carries it.

**Natural Progression Steps**:
1. A person opens a companion from `/me`, in a ceremony of their own circle. The page says where the words are kept and which accounts can open them.
2. They talk for some days. Nothing of it reaches an episode.
3. They choose two takes and one reply for an episode, and take one line out.
4. The page shows the text and the circle that will read it. They touch yes.
5. The circle finds the part in the episode's ceremony, brought by that person.

**Achieved Outcome**: the circle has the idea, in the person's words, and the days that led to it stay with the person.

**Supporting Features**: the ceremony of one's own circle, the home, the page of section 3, the copy of section 6.

## 8. How it is checked

- **K1.** After a private conversation with invented words, a search for those words finds them in that home and nowhere else on the host: not in the Chronicle, not on the wheel, not in another account's session records.
- **K2.** Another account without the right to become administrator tries to open the folder, and is refused.
- **K3.** The accounts the page names are those the host gives that day. A test adds one and finds it on the page.
- **K4.** The backup is restored with the person's half of the key, and fails without it.
- **K5.** A part is taken into an episode. The episode holds the chosen lines, the mark of the cut, and no trace of which conversation they came from.
