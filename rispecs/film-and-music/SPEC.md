# Film and music: a finished piece, where it is listed, and where it is spoken about

> Kin: `film-and-music.kin.md` · State: `STATUS.md` · Issue: jgwill/Miadi#1430
> The reader is `packages/episodic-memory-schema/src/episode-piece.ts`. Its tests are beside it, and those of the site are `tests/pieces.test.mjs`.

## Intent

A person who opens the Chronicle finds its films and its music directly, and plays them there. A person who speaks in a ceremony, writes in its diary or talks with a companion can point at a finished piece, and it plays beside the words.

Only finished pieces are meant. Takes, captures, the files of a ceremony and the voices of a companion are private. They never enter the storage of finished pieces, and nothing here moves them.

## Current reality (2026-12-25, before this work)

| code | fact |
|---|---|
| F1 | Two records name a finished piece: `film/<name>/film.json` (`miadi.film.v1`), and the list `media:` in `episode.yaml` |
| F2 | Three places read them, each with its own code: the episode's page, the connector and the media door |
| F3 | A film played on its episode's page, below the text on a phone. No page listed the films |
| F4 | No record named a piece of music, and no word separated music from a narration |
| F5 | A turn, a diary page and a companion's card named a film by its address and did not play it |

## Desired state

1. **One reader.** It turns both records into one list of pieces, and every surface uses it.
2. **FILM and MUSIC** are pages of the Chronicle, and the first two entries on its own page.
3. **An episode says what it holds** in one line under its title, which opens the pieces in place.
4. **A turn and a diary page play** the finished piece they name.
5. **A companion's card plays** a film, and a piece made with a companion enters an episode by a person's yes to that one file.

## The record

No new record. The two that exist take the same optional fields. An old record stays valid.

| field | what it says |
|---|---|
| `address`, or `media` in a film's version | `miadi-media:<sha256>`: the exact file, and its checksum |
| `title`, `name` | how a person and the short address call it |
| `kind` | `film`, `music`, `sound` or `picture`. Without it, a video is a film, an audio file is a sound and an image is a picture. Only `kind: music` is music |
| `made_by` | who made it, in words for a person. A film's `by` names the session that wrote it, and is not shown |
| `answered_by` | the person who answers for it, when an agent made it or took part |
| `starts_from` | a list of `{ address, title, by }`. A piece continued by someone else is a new piece that names the first |
| `version`, `version_of` | a new version by the same maker. Both stay |
| `made_in` | `{ ceremony, turn }`, ids only. Shown only to a person who may read that ceremony |
| `boundary` | one line, such as "Ask Ben before you use it", shown where the piece plays |
| `may` | what the maker said when they gave it: `read`, `copy`, `continue`, `publish`, each `share`, `ask` or `keep`. A statement, not a rule. Absent means ask |
| `files` | the other files of the piece: `{ role, address, name, made_from }`, with a role such as `score`, `midi`, `tablature`, `sheet` or `sound` |
| `instruments`, `seconds`, `key`, `tempo` | only what was measured or stated |

- The episode is the folder that holds the record, so no field repeats it.
- Who may open a piece is not a field. The episode's audience answers today, and the rules of jgwill/Miadi#1428 answer when they are built.
- Nothing is guessed. A card leaves out what its record does not say.

## The rules

| code | rule |
|---|---|
| R1 | A person sees a piece only where they may already open its episode. A visitor sees no title and no count |
| R2 | A version that is not stored is listed as "not stored yet", with no player |
| R3 | The short address opens the version in force. When two pieces of an episode carry one name, or two episodes carry one number, there is no short address |
| R4 | A turn or a diary page plays an address only when a record of an episode names it. Any other address stays the link it is |
| R5 | A piece on a turn plays for a person who may read the turn and may open the piece. When they may not open it, nothing shows, and the words of the turn stay as they are |
| R6 | One piece plays at a time on a page |

## A turn and a diary page

First the words: the page finds an address in what was said and plays the piece. The medicine wheel does not change.

A person who speaks or writes does not type an address. "Add a piece" lists the films and the music they may open, newest first, and a press puts the address on a line of its own in their text. They read it before they speak, and may remove it.

An episode says what was spoken about in its ceremonies, in one line under its title, closed by default: "2 pieces spoken about here". Opened, each piece plays, with the ways to the last three places that spoke about it. Two rules hold together. Only a ceremony this person may read is read, and only a piece this person may open is shown. What either leaves out is not said.

Then a field: `media: [{ address, title }]`, optional, on a turn and on a diary entry, in jgwill/medicine-wheel. It keeps the exact version. The wheel checks that the address is a URI, and Miadi checks that it is a finished piece. A person then adds a piece from a list, and every turn about a piece can be found by its address.

- The site keeps `miadi-media:<sha256>` for each piece sent and each piece the words name, once, twelve at most. The words stay as they were said.
- A piece the writer may not open is left out, and the answer does not say which. A title is kept only when the writer sent one, because everyone who reads the turn reads it.
- The page shows the field first, then what only the words name. Where the field holds a version of a piece, a short address in the words adds nothing, so a turn keeps playing the version it was about.
- A film's page says where it was spoken about: who, in which ceremony and when, each a way to the turn or the entry. The first rule above holds there: nothing is said of a ceremony this person may not read, not even a number.

A relation between two records was considered and set aside: relations are read as one whole list, so one from a private turn would have to be hidden in every place that reads them.

## A companion's card

A companion names a finished piece in its reply, by its short address or by `miadi-media:<sha256>`. The card plays it above its link, in jgwill/miadi-orchestration-kit.

- The reader's own browser asks `GET /api/chronicle/pieces?address=`, with their sign-in on Miadi, and the file comes from Miadi the same way. The companion's service is asked nothing and keeps no address of a file.
- A reader who may not open the piece, or whom Miadi does not know, keeps the link. So does a reader whose file does not play.
- A share link is given to one person. It stays a link.

## Specified, not built

- **A piece leaves a companion's folder by a yes.** The storage keeps refusing everything under `companion/`, also when a file is renamed. One file passes when a line beside it holds its checksum, who said yes and when. The yes comes from the person whose work or sound is in the piece, and not only from the one who talks with the companion. The companion asks and never answers for the person. In a ceremony that its people accepted as a shared creation, a finished piece enters the episode's record without that question: `GET /api/ceremony/<id>/agreement` says whether they did. This waits for jgwill/Miadi#1428.
- **A recording made for a turn**, below.
- **A turn that names a moment inside a film**, below.
- **The connector and the media door** read with the same reader.

### A recording made for a turn

Today "Record" turns what a person says into text, and the sound is not kept (jgwill/Miadi#884). A person who wants their voice or their playing to be heard in the circle has no way to leave it on their turn.

What will exist: beside the words of a turn, the circle hears the recording its speaker chose to leave.

| code | rule |
|---|---|
| T1 | Keeping the sound is a choice made for each recording, and it starts as no. The person hears it before they speak the turn, and may take it out |
| T2 | The recording belongs to its ceremony. Whoever may read the turn may hear it, and nobody else |
| T3 | It never enters the storage of finished pieces, has no short address and no share link, and is never listed in FILM, in MUSIC or on an episode's page |
| T4 | `media` on a turn names finished pieces only. A recording has its own field, so no reader of `media` can show one by mistake |
| T5 | Its speaker may remove it later. The words of the turn stay, and the turn says that a recording was removed |
| T6 | When it is worth publishing, it becomes a finished piece the way every other does, by a yes to that one file. The recording stays where it is |

To settle before it is built: the place on disk beside the ceremony, and how long it is kept. Both follow what the circle decided for a ceremony's files.

Tests: a person of the circle hears it, a person outside gets the answer they get for the turn, a visitor gets nothing, and the storage of finished pieces refuses the file.

### A moment inside a film

What will exist: a person writes "look at this" about one second of a film, and the film opens there for everyone who reads the turn.

- The address carries the second: `https://media.sanctuaireagentique.com/587/heard#t=40`, the form browsers already use for a video. The version keeps its place before it. A turn that already carries such an address plays the piece today, from its start.
- The card shows the picture of that second, says "from 0:40", and plays from there. A second press on the same control plays from the start.
- A second past the end is left out, and the film plays from its start.
- The player's own menu gives the address of the second on the screen, so nobody writes it by hand.
- Two turns that name two moments of one film are two places of the same piece under "spoken about here".

## Exportation

What another reader of an episode needs is `readEpisodePieces({ films, media })` and this record. It reads no file and decides no access. The caller hands it the records, and asks who may see them.
