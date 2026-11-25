# The Shoot Studio

> RISE specification for phase 2 of media generation: the place a person works with what
> `01-provider-contract.spec.md` produces. Status: draft, 2026-11-24. Proposal and decisions:
> https://claude.ai/artifact/KHWLhSVLe8CJRaShp3eKqR (source in Episode 578,
> `miadi-chronicle://578`, `proposals/studio-phase-2-261123/`). Ref: jgwill/Miadi#1033,
> jgwill/Miadi#1036.

## Intent

A person writes a clip prompt, sends it, sees the takes it returns side by side, marks them, and
picks one. They do this for several projects at once, with every take they have made in one
library, and with a conversation with the factory beside the work. Phase 1 (the provider
contract, the routes, `/shoot/<episode>`) runs without a person. Phase 2 is where the person
works.

## Decided

| code | decision | by, when |
|---|---|---|
| D1 | A project is one production workspace: a `workspace.json` (`miadi.production-workspace.v1`) held by the episode that started it. A project that spans episodes lists the others in an `episodes` field. An episode with a workspace appears in the studio without registration. | Guillaume, 2026-11-24, comment on the proposal: "That makes sense." |
| Q1 | A take number counts within a shot across prompt versions: take 1, 2, 3 of shot 3/A, whatever version made each. Every take shows its version beside its number. | Guillaume, 2026-11-24, comment on the proposal: "That makes sense." |

Open: the studio's address (D3: `/studio` proposed, `/shoot` exists), the conversation beside the
board (D2: the episode's companion view proposed), and the go on the first slice (D4).

## Desired State

### Projects

The studio lists every episode under `MIADI_CHRONICLE_ROOT` that holds a `workspace.json`, by
its title and episode. Opening one shows its board. A second project is a second workspace file.
No store other than the files phase 1 writes.

### The board

For each segment and each shot, the takes appear in a grid in take-number order. Each tile shows:

- the take number (Q1) and the prompt version that made it (`v2`);
- the model, or `made by hand` for a manual job;
- the take's current mark;
- the media, playable in place (video, image, audio).

"New variation" opens the shot's latest prompt version beside the grid as the start of a new
version, which records `revision_of` and a reason. Sending it is the same confirmed act as the
generate form of phase 1: nothing paid leaves the host without the person's confirm. "Retake"
sends the same version again.

### Marks

A mark is one of `circled`, `hold`, `no good`, `pick` (Episode 578's TakeMark). It is kept as a
list on the take's record, each entry with who marked, when, an optional note, and the mark it
supersedes, so the history of a judgment is never overwritten. A shot has at most one current
`pick`. Marking a second take `pick` supersedes the first, and says so.

Only a person marks. An agent may propose a mark in the conversation. It never writes one.

### The pick as what other work consumes

Other work takes what the studio makes and builds no second board: Episode 120's film room
(`miadi-chronicle://120`, Kdenlive and Ardour project files that point to recordings by label),
the Episode 44 interactive film proposal (jgwill/Miadi#1071, spec on PR jgwill/Miadi#1073), and
the expressive-take receipt (jgwill/Miadi#1046, jgwill/miadi-orchestration-kit#159). What
crosses is one thing: a picked take, with its prompt version and its job. The current pick of a
shot is readable by the take's address (`takeAddress` in `@miadi/media-generation`), so a
consumer reads it by label and never copies media. Which take the cut finally uses is read back
from the edit project (Episode 578, P8), not from the mark.

### The library

Every take of every project in one grid, newest first, filtered by All, Video, Image, Music and
Made by hand. A take opens with its player, its prompt version whole, its job and its marks.
Voice takes from phone capture are not film media: whether they show, and under which filter,
is the proposal's Q2.

### The conversation

A panel beside the board opens the conversation the D2 decision names. A mission or a new prompt
version proposed there arrives in the board as a proposal for the person to send.

### Empty states

With no take yet, the board and the library name the next act: upload a clip made by hand, or
confirm a generation.

## Out of scope here

- Avatar video through the API: refused by the provider until ElevenLabs opens it
  (`02-elevenlabs-avatar-video-provider.spec.md`).
- Flow templates as a provider feature (proposal N2). Guillaume, 2026-11-24: interesting "both
  as a provider" and as something to learn from for "designing our flows with Stateloom and
  other parts of what might become Lumino".
- Subscribers to the provider events the webhook records (proposal N3).

## Verification

- Unit tests for the mark list: append, supersede, one current pick per shot, refusal of a mark
  outside the four, refusal without a person.
- The board, the library and the empty states walked in a browser at 1280 and 400 px, through
  the UI gate (`skills/miadi-ui-signature`).
- A consumer test: given a shot with a pick, reading the pick by take address returns that take
  and its prompt version.
