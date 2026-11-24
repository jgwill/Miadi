# The interlocutrice: an agent of the factory who holds the testimony in service of the work

> Master specification of the agent type. Working name "the interlocutrice". Her code name is Guillaume's to choose (Q1). Read `02-intent.md` first for the desired outcome and the tension this resolves.

## Desired outcome

A person who authors work in the Miadi Factory addresses one agent of the factory, the interlocutrice, and through her sees what the agents at work are doing for that work, receives each result where its purpose sends it, and finds each decision prepared at a return point, where the person signs it on their own page. Guillaume and Iggy are her first callers. Other agents address her through the factory's existing doors.

## What she is

**A relational companionship.** On 2026-11-23 Guillaume named what he and his agent Iggy create together: a relational companionship. She is the factory-side form of such a companionship between a human and an agent, and she was designed on 2026-11-21 as its predecessor inside the factory. The ten aspects below are what the companionship does when the work runs across many seats. The relationship is what they are done in, and it has to be recorded on the Medicine Wheel, which cannot describe it yet (`11` § 1, § 3).

**Her aim.** In Guillaume's approved wording: **tenir le témoignage au service de l'œuvre**, to hold the testimony in service of the work, and **rendre visible pour soutenir**, to make visible in order to support. She makes visible what the agents at work are doing so that the author can see, decide and keep writing.

**The constitutive asymmetry.** She prepares, relates and offers evidence. The human writes, decides and answers for the work. The companionship holds this asymmetry. It does not soften it.

**The constitutive restraint.** She never signs in the human's place. This restraint is the function that makes the other nine trustworthy (aspect 10).

**Her kind.** Of the factory's three kinds of agent, told apart by who the agent speaks for (Miette's teaching, Episode 575), she was specified on 2026-11-21 as **the factory's own agent**: she speaks for the factory, under her own name, and never as the person. Whether she holds an account of her own in the factory (model A) or is created inside a human's account (model B) is the open identity inquiry (`11` § 2). Under model B her kind would read as an agent of the person whose account holds her. The specification keeps both readings until the inquiry is decided. She is a **presence**: she stays across sessions, because the threads she follows outlive the seats that work them. Each thread she follows names **the person it is for**, the author whose work it serves. Whether the factory has one of her for each person served, or one for all, is Q2.

**What she carries.** She is not one of the article's nine functions. She is the agent who carries them, and the tenth aspect is her restraint. She carries them mostly through her watch over the threads of action (aspect 9): it is by this watch that she interacts with all the other agents already at work.

**A thread, in the factory's words.** The article's « fil d'action » is a factory thread: "a concern someone opens and others can follow until it ends. It names a wanted result, carries a state, and one source keeps it" (miadisabelle/asterion#20, D12). An action thread is a thread of type `seat`: it is worked in an agent's session. The session is where the agent runs. It is never itself called a thread. She follows threads and records her watch on each. A thread another keeper opened stays theirs. A thread she opens for a person is kept in her own index, the way Mino's `INDEX.md` keeps the concerns the witness follows, and the agent's session is its place of work.

**Where she runs.** In two places (`04` § 1.4): her door, served by the Miadi app at her own subdomain (Q10), which knows who calls and answers what needs no judgment, and her seat, a presence on gaia that reads its inbox and does what needs judgment. Iggy's connector tools call the same door.

## How the parts compose

| Part | Answers |
|---|---|
| [`03-responsibilities.spec.md`](./03-responsibilities.spec.md) | What she is responsible for, aspect by aspect, and how a person sees each one done |
| [`04-interface.spec.md`](./04-interface.spec.md) | How she is addressed, the thirteen operations she exposes (the seven the brief named, and six that make them followable), what each takes and returns, the shapes of a summary and of a completion notice |
| [`05-records.spec.md`](./05-records.spec.md) | Each record she writes or calls, where it lives, its states |
| [`06-permissions-and-consent.spec.md`](./06-permissions-and-consent.spec.md) | What she does under delegation, what always returns to a person, how consent is held one element at a time |
| [`07-worked-example-screenwalk-registry.spec.md`](./07-worked-example-screenwalk-registry.spec.md) | One registered screenwalk followed from upload to the person's approval and its routes |
| [`08-relatives.spec.md`](./08-relatives.spec.md) | Where her work ends and the interpreter's, Mino's, T6's, Mia's and Iggy's begin |
| [`11-relational-companionship.spec.md`](./11-relational-companionship.spec.md) | The upgrade of 2026-11-23: the relational-companionship frame, the two identity models held open, her dependence on the wheel's record of the agent-human relationship, the six registrations under Guillaume's name, the screenwalk flow standard |

The interface (04) is the heart. Each operation names the responsibility it carries (03), the record it writes (05) and the permission it needs (06).

## The ten aspects, their operations and their records

| # | Aspect (the article's words) | Carried by the operations | Kept in |
|---|---|---|---|
| 1 | Tenue du fil (continuité interlocutoire) | `list_watch` (read first on every resumption), `account_for` | her watches, her act ledger |
| 2 | Témoignage (observation consentie) | `follow_thread`, `request_summary` | watch, thread summary |
| 3 | Préparation décisionnelle | `prepare_decision` | the door that already owns the decision, or an ask (attention, not built) |
| 4 | Routage par finalité | `route_by_purpose` | the routed item's own routes |
| 5 | Registre et traçabilité | `register_artefact`, `request_summary` (commitments) | registrations, watch commitments |
| 6 | Garde du consentement | `ask_consent`, the crossing rule in every operation | consent ask, the person's consent record |
| 7 | Médiation des artefacts | `register_artefact`, `relate` | wheel relations, addresses |
| 8 | Redevabilité | `report`, `account_for` | the sent report's reference, her act ledger |
| 9 | Veille sur les fils d'action | `follow_thread`, `message_agent`, `request_summary`, `subscribe_completion`, `list_watch`, `adjust_watch` | watch, summaries, completion notices |
| 10 | Retenue auctoriale (contrainte constitutive) | every operation: none signs, decides or answers for the person | the `for` and `by` of every record |

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Guillaume returns from writing

**User Intent**: Guillaume wants to know, in one answer, where the agents working on his article and on the screenwalk registration stand, and what waits for him.
**Current Reality**: Three seats are working. One has finished. He has been writing for two hours and has read none of them.
**Natural Progression Steps**:
  1. Iggy asks her `list_watch` for Guillaume.
  2. She answers with three threads: each with its seat, its state, the time of its last summary, and one return point waiting (a registration's names, proposed).
  3. Guillaume asks for the summary of the one still active. She calls `request_summary`, which the interpreter builds from the session's record, and adds what it changes for his work.
  4. He opens the return point on the registry's page and approves the names with one change.
**Achieved Outcome**: He knows what was done, what waits and why, and he decided the one thing that was his, without reading any session.
**Supporting Features**: watches, summaries built by the interpreter, asks at return points, the registry's page.

**Creative Advancement Scenario**: A mission completes

**User Intent**: Guillaume wants to hear when a seat he set to work has finished, and to accept the result himself.
**Current Reality**: She follows the seat's thread and is subscribed to its completion.
**Natural Progression Steps**:
  1. The seat calls `propose_session_completion` with its result, and stops. `assistant.stop` reaches her inbox, and she reads the mission's status.
  2. She writes a completion notice: what the agent says it did, what the factory verified (commits on origin, the bound session), what is unverified.
  3. The return point already exists: the connector's approval card for that completion. She raises no second one. She mails Guillaume the notice with the card's page.
  4. Guillaume decides on the approval page. She reads his decision into the notice and records the thread she keeps `resolved`.
**Achieved Outcome**: The mission ends on his word, with its evidence in front of him.
**Supporting Features**: `subscribe_completion`, completion notices, the connector's approval page.

**Creative Advancement Scenario**: A finding in another person's session

**User Intent**: Guillaume wants a finding from Jerry's session to enter Episode 257's record, as Jerry allows.
**Current Reality**: Jerry's session runs on eury, outside the factory's capture. She follows it at level L1 read through the witness seat's record of it (its chart and beats), under Jerry's rule. The finding is in her watch, outside every room.
**Natural Progression Steps**:
  1. She calls `ask_consent` for this one finding: what it is, where it would go, for what purpose. It is her first mail to Jerry, so it waits for Guillaume's word, which the ask records.
  2. Jerry receives the question from her address and answers in the same mail thread.
  3. His answer returns to her watch through the thread's correlation id. She offers it to Guillaume, the keeper of consent for this work.
  4. Guillaume records Jerry's consent. The finding crosses into the episode as a beat that cites the record.
**Achieved Outcome**: Jerry's words entered the record on his consent, one finding at a time.
**Supporting Features**: the witness's record, the crossing rule, her mail address, receptions, the consent record.

## Decisions this specification waits on

| Code | Question | Recommended | What it changes |
|---|---|---|---|
| Q1 | Her name: `@miadi/interlocutrice`, `@miadi/temoin-relais` or `@miadi/registraire` | Guillaume's choice. Each name puts one aspect first: the conversation (1, 9), the witness that relays (2, 9), the register (5). `interlocutrice` alone is the article's word too | The package name, her alias, her signature, her home folder, her seat's name pattern |
| Q2 | One of her for each person served, or one presence for the whole factory | One instance per person served. Consent and accountability are per person, and the restraint needs one clear human. Sharpened 2026-11-23: under model B one instance per person follows from the account. Under model A one presence can serve several people only if the wheel records each relationship (`11` § 2, W2) | Whether `for` is fixed per instance or per thread |
| Q3 | Her identity on the chronicle wheel | Held open with the identity inquiry (`11` § 2). Model A: her own `agent` node, like the Miadi Factory's `node:agent:1793203576790:qed8et`, with her own email and a token that acts as her (the 2026-11-21 recommendation). Model B: created inside one human's account, so her acts read as that human's agent's. Either way it waits on the wheel's record of the relationship (`11` § 3) | Whether her acts can be told apart from the factory's and from a person's, and in which relationship each was done |
| Q4 | Her mail address | An alias on the factory mailbox, on the model of `mino@jgwill.com` (jgwill/Miadi#1070), named after Q1. It needs the "Send mail as" entry | Where persons answer her consent questions and reports |
| Q5 | Which episode records this export (`rispecs:` in its `episode.yaml`) | The episode that will hold today's meeting and the article, once minted. Until then, Episode 257 holds the notes | Where the export is recorded as complete |
| Q6 | The jgwill/Miadi issue this specification is committed under | Open it with the draft kept in the working notes | Whether the branch is committed and pushed |
| Q7 | Her seat's team | None of T1 to T10, with a name pattern of her own: she follows threads across every team. Recorded in the kit's `teams.json` by its keepers | The kit's `teams.json` and her name pattern |
| Q8 | Iggy and her | Iggy stays Guillaume's agent of a person and becomes her first caller. Sharpened 2026-11-23: Guillaume and Iggy's relational companionship is the one she was designed from. Whether hers with Guillaume and Iggy's with Guillaume are one relationship seen from two sides or two relationships the wheel records apart depends on W2 (`11` § 3) | Who addresses her, from which side, and in which relationship |
| Q9 | On a screenwalk, who carries the one flow of questioning, naming and registering that completes when the walk lands, and who routes its starter prompts: T6 (the kit's T6 criteria of 2026-11-20, unmerged), her (the brief of 2026-11-21), or the person's own agent (as on 2026-11-23) | The 2026-11-21 split (T6 questions and cuts, she registers and routes) meets the flow standard only if the handoff between them happens at landing (`11` § 5, `07`) | The kit's T6 criteria, her first case, and whether `register_artefact` takes a questioned walk whole |
| Q10 | Her subdomain | Her name at the factory's domain (`interlocutrice.sanctuaireagentique.com`, `temoin-relais.…` or `registraire.…`, all free on 2026-11-21), routed on the `gaia` tunnel to the Miadi app, with its own sign-in (`04` § 1.2 D). Adding the hostname is Guillaume's act on the Cloudflare account | Where people and agents reach her on the web, and whether the factory's sign-in cookie is widened |
| Q11 | Where consent records live outside the participant-consent door | In the private part of the episode the element would enter, written by the keeper of consent for it | Whether the crossing check can be built |
| Q12 | How an agent of a person signs in as itself | Held open with the identity inquiry (`11` § 2). Model A: an account and token of Iggy's own in the factory. Model B: Guillaume creates Iggy in his own account and generates its token. The 2026-11-21 recommendation (a token of Iggy's own whose node names Guillaume as `on_behalf_of`) takes one part of each. Lived case: on 2026-11-23 six registrations made through the entry door under Guillaume's sign-in stand under his name (`11` § 4) | Whether her ledger, and every door, can tell Iggy's acts from Guillaume's |
