# @miadi/chronicle-tui

Browse the Miadi Chronicle from a terminal. `miadi-chronicle` lists every
episode, filters them as you type, searches their text, reads a vessel's
files, and opens the room, the wheel or the vessel.

```bash
npm i -g @miadi/chronicle-tui
MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle miadi-chronicle
miadi-chronicle 349                        # open on one episode
miadi-chronicle --search "talking circle"  # open in full-text mode
miadi-chronicle --root <dir>               # another checkout
```

On Termux, install with `--ignore-scripts`. Node 22 or later.

## Keys

| key | does |
|---|---|
| `/` | type a filter (Enter or Esc leaves the filter) |
| Tab | title filter or full-text search. In an open file: the next reference (Shift+Tab: the previous one) |
| ↑ ↓ `j` `k`, PgUp PgDn, `g` `G` | move |
| Enter, `l`, → | open: an episode's files, a file, a search hit |
| Enter on a reference | a chronicle reference opens that episode. A ceremony or circle shows its doors |
| Esc, `h`, ← | back |
| `o` | the doors of the reference, file or episode in focus: room (local, tailnet, public), wheel, vessel. Enter opens one |
| `r` | the phone door as a QR code (`i` inverts it for a light terminal) |
| `p` | the five-stage proof (git and the wheel, on demand) |
| `a` | the episode's attention items. With the writer token, Enter on an open one answers it |
| `v` | hold a Miadi review in the episode (writer token) |
| `?` | all keys · `q` quits |

Under 90 columns (a phone, a narrow split) one pane shows at a time: the list
gives its whole width to titles, the selected episode's full title and reading
sit under it, and Enter opens the episode as a card with its goal and files.
Wider, the list and the episode sit side by side. The list shows how long ago
each episode was (`3d`, `5w`, `4mo`) instead of the full date, which the
episode card spells out.

No Ctrl chord is taken, so tmux (`C-b`) and herdr (`prefix+…`) keep theirs.
tmux drops OSC 8 links unless `hyperlinks` is in `terminal-features`
(`set -as terminal-features ',*:hyperlinks'`), so every door also prints its
full address.

## Acting through the Miadi app

Reading needs no one. Anything that depends on who is reading, and every
write, goes through the Miadi app's own routes, with its own gate.

```bash
miadi-chronicle --env ~/.env.miadi-writer        # a file holding MIADI_API_TOKEN_WRITER
miadi-chronicle --url https://miadi.tail3b11eb.ts.net
```

- **The token** is `MIADI_API_TOKEN_WRITER`, sent as `Authorization: Bearer`.
  `--env <file>` loads `KEY=value` lines first (`export`, quotes and `#`
  comments are understood, nothing is expanded), so the file can also set
  `MIADI_CHRONICLE_ROOT`.
- **The app** is `--url`, else the first of `MIADI_WEB_URL` (or
  `127.0.0.1:3335`), `MIADI_URL_BASE_INTERNAL`, `MIADI_URL_BASE` whose
  `/api/health` answers.
- **The header** names who the app says is reading (`GET /api/identity/me`),
  or says `read-only`.
- **A ceremony or circle reference** opens as a card for a reader the app lets
  in (`GET /api/ceremony/{id}`, `GET /api/circles/{id}`): its kind, direction,
  intention, episode or facilitator, and what your seat may do. Never its
  turns. Anyone else, or a refusal, gets its doors.
- **Attention** (`a`) lists the episode's items through the app, or from the
  vessel on disk when no app answers. Answering posts to
  `POST /api/chronicle/attention`.
- **A review** (`v`) posts to `POST /api/chronicle/episodes/{ref}/reviews`.

Write actions declare `effect: "write"` and are offered only when the app
accepted the token.

## Where each read comes from

The browser holds no chronicle rules of its own:

| what | from |
|---|---|
| the catalog, and each episode's theme, direction and arc | `@miadi/inquiry-weave` (`buildChronicleCatalog`, `readEpisode`) |
| an episode's summary, file list and file text | `@miadi/episode-vessel` |
| full-text search, and what `.miadiignore` hides | `@miadi/episode-vessel` (`searchVessels`) |
| references in a file: `miadi-chronicle:`, `miadi-ceremony:`, `miadi-circle:`, `{{ … }}` | `@miadi/inquiry-weave` (`findTextReferences`) |
| the doors, as OSC 8 links | `@miadi/inquiry-weave` (`resolveForTerminal`, `resolveWheelRefForTerminal`) |
| the five-stage proof | `@miadi/inquiry-weave` (`episodeDoorStatus`) |

A ceremony or circle shows its addresses only. Ceremonies are private until
their page sees the reader's seat, so nothing the wheel holds about one is
read here (jgwill/Miadi#680).

Readings are guesses from keywords in an episode's name and title, and an
episode with no keyword reads by its number's turn of the wheel. The detail
pane labels them "reading" for that reason.

## Actions

Every operation is an entry in one registry (`DEFAULT_ACTIONS`): a key, a
label, when it applies, and a function that calls the door that owns the
operation. The key bar is drawn from it. A host adds its own:

```tsx
import { render } from "ink"
import { App, type ChronicleAction } from "@miadi/chronicle-tui"

const mine: ChronicleAction = {
  id: "say-hello",
  key: "H",
  label: "hello",
  effect: "read",
  matches: (input) => input === "H",
  available: (context) => Boolean(context.episode),
  run: (context) => context.status(`hello from ${context.episode!.name}`),
}

render(<App root={process.env.MIADI_CHRONICLE_ROOT!} actions={[mine]} />)
```

An action that changes anything declares `effect: "write"` and calls the
existing door for it (the episode API, inquiry-weave, the ceremony routes),
never the files directly. Version 0.1 registers reading actions only.

Ref: jgwill/Miadi#706
