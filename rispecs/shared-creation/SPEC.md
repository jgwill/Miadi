# Shared creation: one agreement when a person takes a seat, and no question after it

> Kin: `shared-creation.kin.md` · State: `STATUS.md` · Issue: jgwill/Miadi#1440
> The answer is `lib/shared-creation.ts` and `GET /api/ceremony/<id>/agreement`, tested in `tests/shared-creation.test.mjs`. The touch and its record are in jgwill/miadi-orchestration-kit, `claude/mia-episode-companion/phone-capture/` (`touch.mjs`, `shared-creation.mjs`), tested there.

## Intent

Taking part in a ceremony is already making something together. What a person puts there becomes part of a creation they all make, agreed from the moment they put it there. The companions stop asking for a yes at each step. The factory holds this, in words the people accepted with a touch, and not in the memory of an agent.

## Current reality (2026-12-25, before this work)

| code | fact |
|---|---|
| F1 | No place in the application said what becomes of what a person puts in a ceremony. Each companion asked, at each step |
| F2 | A circle carries `explicit_sharing_consent`, `true` by default for every circle. It says nothing of what a person accepted, and nothing here reads it as an agreement |
| F3 | The site knows a person by a token, in a cookie or in a header. An agent may hold a token that answers as a person |
| F4 | The companion's page knows a person by the login their own network gives to their device |

## Desired state

1. **The text.** Six points and one button, in English and in French, one file for each version in `docs/agreements/shared-creation/`. A version a person may have met never changes. A changed word is a new version with a checksum of its own, and it is met again. What was accepted before stays readable.
2. **Met where people make something together, and discreet everywhere.** A ceremony can be a conversation where nobody makes a piece, so the agreement takes its place only where somebody holds it (`shared_creation`). It blocks nothing. "Where it stands" says the rest. The way to it always stays: on the companion's page, under "Where this conversation is held", and on the ceremony's page.
3. **Accepted by the person's own touch.** Their own login, on a device of theirs. Nothing else accepts: no agent, no token, no list of participants.
4. **One answer that code reads.** Who accepted, which version, and whether it holds.
5. **Nothing is asked inside it.** Between people who accepted, what is made there goes, and is continued, changed, combined and played, and no agent asks. A sound to which a person gave a rule of its own keeps that rule. A voice recording is neither published nor copied.
6. **Outside it, the rules hold** (`rispecs/sharing-rules/`, jgwill/Miadi#1426): a file goes to a guest by a rule or by a yes.

## The answer

`GET /api/ceremony/<id>/agreement`, for whoever may read the ceremony, a companion's hook included.

```json
{
  "ceremony": "<id>",
  "shared_creation": true,
  "text": { "id": "shared-creation", "version": 1, "date": "2026-12-25", "sha256": "…", "license": "CC-BY-SA-4.0",
            "title": { "en": "…", "fr": "…" }, "points": { "en": ["…"], "fr": ["…"] }, "button": { "en": "…", "fr": "…" } },
  "earlier_texts": [],
  "people": [{ "person": "node:human:…", "name": "…", "seat": true, "holds": true,
               "accepted": { "at": "<time>", "version": 1, "sha256": "…", "current": true }, "stopped_at": null, "before": [] }],
  "you": { "person": "node:human:…", "name": "…", "seat": true },
  "accept_at": "https://<the companion's page>/api/agreement"
}
```

- `shared_creation`: at least one person's acceptance holds now.
- `people`: the people seated there, and whoever accepted and has left since. Agents are not listed: point 2 of the text covers the companions.
- `holds`: they accepted and did not stop. `current` is false when a newer version waits for them, and the one they accepted holds meanwhile.
- `stopped_at`: from when nothing new of theirs enters. What was given before stays shared (point 6).
- `earlier_texts`: the older versions somebody accepted there. Both pages open them to the person who accepted them.
- The answer carries no login and nothing of a device.
- When the wheel or the record cannot be read, the answer is an error. It never says "nobody accepted" then, and a reader treats an error as not known.

## Where it stands

| who reads | the companion's page | the ceremony's page |
|---|---|---|
| Nobody holds it there | Nothing among the words. The menu, "Where this conversation is held", has the six points and the button | One closed line in muted text, the last of the page. No sign for it in the bar |
| Somebody holds it, and this person has a seat and does not, or a new version waits for them | One closed line at the top of the words: the title and who accepted | The same line, under why the ceremony is held |
| This person holds it | Nothing among the words. The menu keeps the way back | The same line, with the day they accepted. How to stop is inside |
| Somebody Miadi cannot tell | Nothing among the words. The menu says why no button is there | They have no seat: the line only where somebody holds it |

A line is one row, at least 44 px to touch. It opens the card where it stands, and closes it again. Coming back from the touch, or an address that ends in `#agreement`, opens the card wherever it stands, so nobody misses what was kept or refused.

## The rules of a touch

| code | rule |
|---|---|
| T1 | The login is the one the network wrote for the request. A bearer token beside it refuses the touch |
| T2 | The connection was brought by the network's own service, or by the tunnel of another network. A program of the host is refused, whatever it writes in its headers |
| T3 | The network names the device: signed in with that login, no server, and no Linux computer, because agents work on those. The person is told to touch it on their phone or tablet |
| T4 | It was sent by the companion's page itself, or by a listed address of this site. Another site cannot make a person's browser accept |
| T5 | Miadi knows a person by that login, and that person has a seat in the ceremony |
| T6 | The version and the checksum sent are those of the text shown now. Otherwise the person reads it again |
| T7 | One acceptance is one line, however many times the button is touched. A line is added and none is changed: `accept`, or `stop` for what comes after |
| T8 | When Miadi does not answer, nothing is kept, and the person is told so |
| T9 | The form of the ceremony's page names the person the page was shown to. A device signed in to its network as another person is refused, so nobody accepts for somebody else by mistake |

A line says the person, their login, the ceremony, the version of the text with its checksum, the language they read, the time, and which door it came by. It is kept in `agreements.jsonl` beside the identity records of the host, read by the host's service account alone, and never in an episode's folder.

The site has no door that accepts. The button of the ceremony's page is a form that goes to the companion's page and comes back with `agreement=accepted`, `agreement=stopped` or `agreement_refused=<code>`. The site says what a code means in its own words, in the person's language, because an address could carry anybody's words. A refused stop says that the person is still in the agreement, and a refused acceptance that nothing was kept: `agreement_act=stop` in the address the form names tells the two apart. The codes: `login`, `device`, `network`, `guest`, `away`, `nobody`, `seat`, `other`, `changed`, `failed`.

A device that cannot touch the button reads the text and is told why, and where to touch: it does not reach that page, it is a Linux computer, or that page does not answer (`accept_at` is null). Whoever accepted is told where they can stop, which is another place of that page than where they accept.

A closed ceremony asks nobody on its page. Whoever accepted an earlier version reads that it holds, and that a later one exists.

## What the agreement covers

1. What a person who accepted put in the ceremony, before or after their touch, until they stop.
2. What was made there from it, by anybody who takes part, the companions included.
3. Not what an agent brought from elsewhere. The rules hold for it.
4. Not a sound to which a person gave a rule of its own, and not a person's voice recording.
5. It opens no earlier hour. A guest who reads a conversation from 14:00 still reads it from 14:00.
6. The order of an answer: what was said of this very thing, then the agreement, then a rule on a set, then a question.

## Scenarios

1. A musician takes a seat where a piece is being made, opens the conversation on their phone and sees one line: "We make this together", and who accepted. They touch it, read the six points in French and touch the button. Once they close the card, nothing of it is left among the words. The ceremony's page says since when they accepted.
2. An administrator's token, held by an agent, asks for the same. There is no door for it on the site, and the companion's page refuses it.
3. The text changes. The musician meets version 2. Version 1 holds for them until they touch the button again, and stays readable.
4. They stop. What they add from then on is outside it. The piece they made together stays shared.
5. Somebody talks with a companion in a circle of their own, where nobody makes a piece. No agreement stands before them, on either page. The day they want to make something there, the menu has it, and so does the last line of the ceremony's page.
6. Two people accepted. One of them asks for the score on a card. It opens, and the companion asks nobody. The sound that carries a rule of its own stays closed beside it.

## Path

1. The text, the answer and the card of the ceremony's page, here. The button, the touch and its record, in jgwill/miadi-orchestration-kit.
2. There: between people who accepted, the files of a card go, and the companion's skill and hook ask nothing.
3. There: outside it, the first phase of `rispecs/sharing-rules/`, with its test C7.
4. Here: `/terms` points to this text for creative work.

## Open

- A lawyer has not read this text. The card says so.
- Point 4 of the text names a licence, CC BY-SA 4.0. It is a proposal until the people who meet it accept it.
