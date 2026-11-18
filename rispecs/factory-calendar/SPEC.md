# The factory's calendar: events, invitations, and the circles they meet in

Proposed 2026-11-18 by Mia for the Miadi Factory, at Guillaume's request: "drafting Rise Framework for calendar events so that you can manage calendar and their relation to talking circles etc. should be proposed specs". Only the answer to an invitation (section 2) is built. Everything else is proposed. The decisions it waits on are listed in section 8, under codes CD1 to CD6.

## Desired outcome

Every event the factory takes part in exists as three records that name each other:

- the **calendar event**, which says when it happens and who is invited;
- the **ceremony** in a talking circle, which says where it is held and keeps what is said there;
- the **episode**, which holds the work the event is about.

A person who opens any one of them reaches the other two. The factory answers the invitations addressed to it. Before an event, its circle sees when the ceremony meets. After it, what was said and decided is in the ceremony's turns and closing, readable by the people seated there, and not in one person's memory or notes.

## Current reality

`01-current-reality.md`, in short:
- The factory's mail credential opens its mailbox and its own Google Calendar (CalDAV). It receives invitations by mail and, since 2026-11-18, answers them. Its calendar already holds the events it is invited to. Nothing in Miadi reads that calendar yet.
- The calendar tools on this host act as Ava and as Guillaume.
- The connector drafts an `.ics` that nothing reads afterwards.
- A ceremony records when it was opened, never when it meets.
- On 2026-11-18 Thursday's circle had a calendar event and no ceremony, and the event had no location.

## Structural tension

Guillaume plans the factory's work in time: talking circles, teachings, a film evening, a talk. He sees a calendar inside the factory that lets a resolution wait for a planned event, and that feeds a public event wall. Today, when an event is planned, its calendar lives in one person's Google account, its conversation lives in a ceremony opened by hand (or not opened), and its work lives in an episode. Nothing makes one lead to the others. The factory has a calendar of its own, reachable with the credential it already holds, but nothing in Miadi reads it or writes to it. So the factory learns of an event when an invitation reaches its mailbox, and it plans none.

## 1. The three records, and how they name each other

| record | where it lives | its identity | names the others by |
|---|---|---|---|
| calendar event | the organizer's calendar (Google Calendar today) | the iCalendar `UID`, with `RECURRENCE-ID` for one occurrence of a repeating event | its description: the ceremony room's address, the circle's address (`miadi-circle://…`), the episode's address (`miadi-chronicle://<n>`) |
| ceremony | the chronicle wheel | the ceremony id (`miadi-ceremony://<uuid>`) | a planned meeting (section 5): start, end, time zone, place, and the event's `UID` |
| episode | the chronicle | its number | the ceremony's episode binding, which already exists (`episode_path`, `episode_number`) |

- The event's description is written in a form a person reads and a parser finds. One line per relation, `Ceremony: <url>`, `Circle: miadi-circle://<id>`, `Episode: miadi-chronicle://<n>`, follows the `Key: value` header form that Page posts already use (jgwill/Miadi#642).
- Thursday's invitation already carried ceremony addresses in its description, for the two posts on its agenda. The proposal makes that habit a rule, and adds the ceremony of the meeting itself.
- How Miadi addresses a calendar event in its own grammar (`@miadi/reference-ui`) is a name. It waits on CD1. Until then, a record names an event by its `UID`.

## 2. An invitation the factory receives

**Built (2026-11-18):** `answer_invitation.py` answers accept, tentative or decline by iCalendar REPLY, from the factory's attendee address to the organizer.
- It answers only an authenticated organizer who is the sender, and only for an attendee line that is the factory's.
- An answer reaches a person, so it is sent on a person's word. Under the gate of jgwill/Miadi#1015 (a permission to write to the factory, an authenticated sender, Jev's score), an invitation from a permitted person could be answered without that word (CD5).

**Proposed:**
- `mail.received` carries the invitation's own facts when a message holds one: `invitation: { method, uid, sequence, start, end, time_zone, summary, organizer, location? }`, bounded like the rest of the fact, never the description's text. Then a reception (`@miadi/receptions`) can expect an invitation from a person, or for a circle, and record it, the way it already expects an answer in a thread. The field lands in `@miadi/hooks-core`, beside `authentication`.
- When an invitation names a ceremony or a circle in its description (section 1), the reception that records it writes the invitation's `UID` and time into the ceremony's planned meeting (section 5). When it names neither, the factory asks the organizer, by its one line to the person who prepared the reception, where the event is held.
- **An update** (`METHOD:REQUEST` with a higher `SEQUENCE`) changes the planned meeting and is written in the ceremony as a turn by the factory: the time moved, from what to what.
- **A cancellation** (`METHOD:CANCEL`) is also written in the ceremony as a turn. It never closes or deletes a ceremony: the circle decides whether the conversation still happens.

## 3. An event the factory plans

Proposed. The factory has not yet organized an event.

- **Where the event starts.** A facilitator plans a ceremony with a time, in the ceremony room, holding `facilitate_ceremony` and a facilitator seat. The planned meeting is written on the ceremony first. The calendar invitation is prepared from it, never the other way around, so the conversation's place exists before anyone is invited to it.
- **What is prepared.** An iCalendar `METHOD:REQUEST`:
  - its `UID` is derived from the ceremony id, so the same ceremony never makes two events;
  - the summary is the ceremony's first intention;
  - the description carries the agenda (the intentions) and the three relation lines of section 1;
  - the attendees are the circle's members who have an email on the wheel;
  - the location is the ceremony room's address, plus a call link when the facilitator gives one.
- **Who sends it.** Sending an invitation reaches people, so the facilitator sends it, with one act that shows the attendees and the text first. `prepare_calendar_event` in `@miadi/connector` becomes this act's draft. Its `calendar_event_draft` record names the ceremony, and approving it sends. The draft that nothing reads today gains a reader.
- **How it travels.** Three roads, and CD2 chooses:
  - **its own calendar, over CalDAV**: the factory reads and writes events in its Google Calendar with the credential it already holds (`01-current-reality.md`). This is the "calendar within miadi@sanctuaireagentique.com" of `AGENTS.md`, and the circle can be given access to it from Google Calendar. Not yet tried: writing an event, and whether Google invites an event's attendees when it is written this way. CalDAV at that address is Google's older door, and Google may retire it.
  - **by mail (iMIP)**: the factory sends the `REQUEST` from its own address, keeps the event's state on the ceremony, and reads the answers that come back as REPLY messages in its mailbox. It works with any calendar the invited people use.
  - **by the Calendar API**: OAuth on miadi@jgwill.com with the calendar scope, a grant nobody has made yet.
  The first two need nothing new to be granted. Together they make a calendar people can open, plus invitations that every calendar reads.
- **Who the organizer is.** The factory's address or the facilitator's own (CD3). With the factory as organizer, the answers come back to the factory's mailbox, where they are recorded. With the facilitator as organizer, the event sits in the facilitator's calendar, and the factory is an attendee like everyone else.
- **Answers that come back** (REPLY to a factory-organized event) are recorded on the ceremony's planned meeting, one line per attendee, so the facilitator sees from the ceremony who is coming.

## 4. From the event to the ceremony, and back

- **Before.** The ceremony is opened (its east) by the facilitator at or before the planned start. Opening it early is how the circle reads the agenda in advance. The factory reminds nobody by itself. A reminder is the calendar's own work.
- **During.** People speak turns. The factory speaks only its own turns, as the Miadi Factory person. A Page post spoken in the ceremony follows its approval path (jgwill/Miadi#642).
- **After.** The ceremony's closing records what was decided. The organizer adds the closing's address to the event's description as a `Closing:` line. For a factory-organized event, the factory does it by a REQUEST with a higher `SEQUENCE`, so every attendee's copy of the event leads to what came of it.
- **The episode.** It holds the files, and the event's work lands there (for example the two posts, or a recording). The episode page shows the events its ceremonies planned, newest first.

## 5. The planned meeting on a ceremony

A ceremony gains one optional field, upstream in `@medicine-wheel/ontology-core`, because the wheel owns the ceremony's shape:

`planned: { start, end, time_zone, place?, call?, calendar_uid?, sequence?, organizer?, answers?: [{ person_id?, email, answer, at }] }`

- `start` and `end` are ISO 8601 with offset, and `time_zone` is an IANA name.
- `calendar_uid` and `sequence` are the event's, when one exists.
- `answers` holds what came back for a factory-organized event.

The field's name and shape are proposed (CD4). They change in jgwill/medicine-wheel first, by its issue, its release and then the bump here, as the skill `medicine-wheel-upstream-delivery` says.

## 6. Who may do what

| act | who | how it is held today |
|---|---|---|
| see when a ceremony meets | anyone who may open the ceremony | the ceremony's own reading rules |
| plan a meeting on a ceremony | a facilitator of its circle | `facilitate_ceremony`, plus a facilitator seat |
| send the invitation | the same facilitator, with one act | the same |
| answer an invitation for the factory | a person's word today; the #1015 gate later (CD5) | a person's word |
| subscribe to the factory's calendar (API road only) | the members of the circles whose ceremonies are planned there | seats in circles |

No new permission is needed for the first three acts. A permission for answering on the factory's behalf without a person's word is part of jgwill/Miadi#1015, and its name waits there.

## 7. Facts

Each change is a fact in the event ledger, in the envelope the gateway already takes (`miadi.hooks.v1`), so that a subscriber who is not a person can follow the calendar too. Those subscribers are described in `rispecs/events/01-factory-fact-subscriptions.spec.md`, held by Episode 548 (miadi-chronicle://548). The facts are:
- an invitation received (inside `mail.received`, section 2);
- an invitation answered;
- a meeting planned, moved or cancelled on a ceremony;
- an invitation sent;
- an answer recorded.

Their names wait on CD6.

## Creative advancement scenarios

**Creative Advancement Scenario**: The factory is invited to a circle

**User Intent**: Guillaume wants the factory seated at Thursday's talking circle, and wants the circle to start from the two posts waiting in the Guillaume Coder Page circle.
**Current Reality**: The invitation arrives as factory mail uid 128. No ceremony exists for the meeting, and the event has no place.
**Natural Progression Steps**:
  1. The mail service records the arrival. With section 2's field, the fact carries the event's `UID`, time and organizer.
  2. On Guillaume's word the factory accepts. The organizer's event shows the factory as accepted.
  3. The description names no ceremony for the meeting itself, so the factory says so to Guillaume in one line and proposes the circle where the agenda's posts already wait.
  4. Guillaume opens the ceremony there with the planned meeting. The event's description gains its `Ceremony:` line.
**Achieved Outcome**: At 10:00 the people invited open the event and reach the ceremony. The posts can be approved there, and what was said stays in the circle.
**Supporting Features**: `answer_invitation.py`; the invitation field on `mail.received`; the planned meeting on a ceremony; the relation lines in the description.

**Creative Advancement Scenario**: A facilitator plans a circle in time

**User Intent**: A facilitator wants a circle to meet on a date, with the right people invited and the agenda read in advance.
**Current Reality**: Today the facilitator writes an event in their own calendar, by hand, and opens a ceremony separately, or never opens one.
**Natural Progression Steps**:
  1. In the ceremony room, the facilitator gives a start, an end and, if wanted, a call link.
  2. The factory prepares the invitation from the ceremony: summary, agenda, relation lines, and the members with an email.
  3. The facilitator reads it and sends it with one act.
  4. The answers come back to the factory and show on the ceremony, one line per person.
**Achieved Outcome**: The meeting exists once, on the ceremony, and every invited person's calendar leads to it.
**Supporting Features**: The planned meeting; `prepare_calendar_event` as the draft; the iMIP road or the API road (CD2); the facilitator's one act.

**Creative Advancement Scenario**: An event outside the factory, held by an episode

**User Intent**: Guillaume wants an evening outside the factory to be prepared and remembered: on 26 November, the RIDM talk "Indigenous Cinema: Stories and New Forms" at 17:00 and the film Ceremony at 20:15.
**Current Reality**: The two events are named in Thursday's invitation as a "Nov 26 thread" for the pilot. No tickets are bought, and nothing in the factory holds them.
**Natural Progression Steps**:
  1. The events are planned on a ceremony of the episode that holds the evening's work, as planned meetings whose place is outside the factory.
  2. The episode page shows the evening, and the ceremony gathers what is prepared before it.
  3. Afterwards, a north ceremony gathers what each person saw. Its closing is linked from the event.
**Achieved Outcome**: The evening is prepared where the work is, and what it gave is kept with the episode.
**Supporting Features**: The planned meeting with an outside place; the episode's events list; the `Closing:` line.

**Creative Advancement Scenario**: The event moves

**User Intent**: An organizer moves an event by an hour, and wants the circle to know.
**Current Reality**: Today a moved event changes in each attendee's calendar, and the ceremony keeps the old time in nobody's record.
**Natural Progression Steps**:
  1. The update arrives with a higher `SEQUENCE`.
  2. The reception writes the new time on the planned meeting.
  3. The factory speaks one turn in the ceremony: the time moved, from what to what.
**Achieved Outcome**: The circle reads the change where it talks, and the calendar and the ceremony agree.
**Supporting Features**: The invitation field (with `sequence`); a reception for a circle's events; the factory's own turns.

## 8. Decisions this specification waits on (Guillaume)

- **CD1.** How Miadi addresses a calendar event in `@miadi/reference-ui`, for example `miadi-calendar://<uid>`. This is a name.
- **CD2.** The road: the factory's own calendar over CalDAV, invitations by mail (iMIP), or the Calendar API with a new OAuth grant. Recommended: CalDAV for the factory's calendar and iMIP for invitations, both with the credential it already holds, once a written test event confirms that CalDAV writing works.
- **CD3.** Who is organizer of an event the factory prepares: the factory's address, so answers are recorded, or the facilitator's own.
- **CD4.** The planned meeting's field name and shape on the ceremony, in jgwill/medicine-wheel.
- **CD5.** Whether, once jgwill/Miadi#1015 is built, the factory answers invitations from permitted people without a person's word.
- **CD6.** The names of the calendar facts.
