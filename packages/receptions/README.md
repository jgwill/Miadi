# @miadi/receptions

A reception is prepared once, by a person, for one named event. When the event arrives, what was
prepared happens: the arrival is written where the work is, or a person finds a session ready to
start. No agent has to be awake for it, and the person who prepared it is told in one line.

In the Miadi stack, `@miadi/hooks-core` defines the events and `@miadi/hooks-gateway` records each
one once and hands it to a folder per subscriber. This package is one subscriber: it reads its inbox
and lets the receptions that expect an event act on it. It has no dependency and reads events as
plain JSON, so any event the gateway hands over can be expected.

## A reception

```json
{
  "id": "answer-about-the-handle",
  "title": "The participant's answer about the handle",
  "expects": {
    "event": "mail.received",
    "where": [
      { "path": "from.address", "equals": "participant@example.org" },
      { "any": [
        { "path": "thread.in_reply_to", "in": ["<asked@mail.example.org>"] },
        { "path": "thread.references", "includes_any": ["<asked@mail.example.org>"] }
      ] }
    ]
  },
  "prepared": "His words go into feedback.md with their date, and the folder's decision model runs.",
  "prepared_by": { "kind": "person", "name": "Guillaume", "email": "guillaume@example.org" },
  "may": ["record"],
  "record": {
    "file": "/srv/work/folder/feedback.md",
    "copy": "mail_body",
    "command": { "argv": ["/usr/bin/node", "/srv/work/folder/on-arrival.mjs"], "cwd": "/srv/work/folder" }
  },
  "tell": { "note": "The factory mail seat replies to him." }
}
```

- `expects.event` is the event's name. `expects.where` lists what must be true of its payload, 1 to
  20 conditions that all hold: `equals`, `in` (the value is one of), `includes_any` (the list holds
  one of), and `any` (one of these conditions holds). A reception with no condition is refused.
- `may` lists `record`, `offer`, or both. `start` is refused: an event does not start an agent.
- `repeats: true` keeps the reception waiting after its first event. Without it, the first event
  that arrives meets it.

## What a reception does

**record.** The arrival is appended to `record.file`, with its date. `copy: "facts"` writes one
line saying what arrived. `copy: "mail_body"` writes the words of the email as a quotation, under a
heading with the date, the mailbox's number for the message and the sender. The words are read in
the mailbox at that moment: the event itself never carries them. The messages a reply quotes under
it are left out. The folder of the file must exist. An arrival already in the file, by its event
or by its mailbox number, is not written twice.

Then `record.command` runs, when the reception names one and the arrival is in the file: a program
and its arguments, started without a shell. Nothing from the event is passed as an argument. The
program finds what it needs in its environment:

| variable | holds |
|---|---|
| `MIADI_RECEPTION_ID` | the reception's id |
| `MIADI_RECEPTION_EVENT` | the event's name |
| `MIADI_RECEPTION_EVENT_KEY` | the event's idempotency key |
| `MIADI_RECEPTION_EVENT_FILE` | the path of a file holding the event |
| `MIADI_RECEPTION_FILE` | the file the arrival was written into |

**offer.** A prepared session is made through `POST /api/tide/prepared` of a Miadi site, from the
reception's `offer`: team, session, folder, launch, model, remote, prompt, note, shown_to. The people
in `shown_to` find it in the cockpit, read it and start it themselves.

**tell.** With `tell`, the person who prepared the reception receives one line by email: what
arrived, where it was written, how the command ended, the link of the prepared session, and the
reception's `note`.

Each step is written in the store's ledger when it is done. An event handed over twice repeats
nothing. A step that fails is tried again at the next drain, three times, then given up, and the
line the person receives says what did not happen.

## Commands

```sh
miadi-receptions add reception.json     # keep a reception
miadi-receptions list                   # the receptions and their state
miadi-receptions show <id>
miadi-receptions check <id> event.json  # would this event meet it? Nothing is done
miadi-receptions withdraw <id>
miadi-receptions ledger --last 20       # what the receptions did
miadi-receptions run                    # take the inbox once
miadi-receptions run --watch --every 10 # keep taking it, as a service
```

`check` reads an event file from the inbox, or one line of the gateway's `ledger.jsonl`.

## Configuration

| variable | default | holds |
|---|---|---|
| `MIADI_RECEPTIONS_DIR` | `/srv/miadi/factory/receptions` | the store: `records/`, `events/`, `ledger.jsonl`, readable by its owner alone |
| `MIADI_EVENTS_DIR` | `/srv/miadi/events` | the gateway's folders |
| `MIADI_RECEPTIONS_SUBSCRIBER` | `receptions` | the inbox's name under `MIADI_EVENTS_DIR/inbox/` |
| `MIADI_FACTORY_MAIL_SCRIPTS` | none | the folder of `read_mail.py` and `tell_mail.py`. Without it, `mail_body` and `tell` fail with the reason |
| `MIADI_URL` | `http://127.0.0.1:3335` | the Miadi site `offer` calls |
| `MIADI_PUBLIC_URL` | none | put before the prepared session's link in the line a person receives |
| `MIADI_API_TOKEN_WRITER` | none | the write token `offer` sends. Read from the environment, or as one literal key of the file `MIADI_ENV_FILE` names |

## In code

```ts
import { ReceptionStore, drain, hostActors, parseReception, subscriberInbox } from "@miadi/receptions";

const store = new ReceptionStore("/srv/miadi/factory/receptions");
const parsed = parseReception(JSON.parse(text));
if ("reception" in parsed) store.add(parsed.reception);
await drain({ inbox: subscriberInbox(), store, actors: hostActors() });
```

`act(reception, event, store, actors)` runs one reception for one event. `Actors` is the seam:
`readMailBody`, `run`, `offer`, `tell`. A host gives its own, and a test gives fakes.
