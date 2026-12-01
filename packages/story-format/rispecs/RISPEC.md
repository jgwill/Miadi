# @miadi/story-format — specification

**Desired outcome.** One package holds the story document, so the generator, NCP Studio, the Story Architect studio and the factory read and write the same shape.

**Status (2026-12-01).** Built at 0.1.0: the schema, its Markdown, the converter. The full specification of the format is kept where the format was made, and is not repeated here: see [story-format.kin.md](story-format.kin.md).

## What the package holds

| Entry point | Contract |
|---|---|
| `./schema` | `storySchema` is version 3: `version`, optional `links`, required `telling`, `title`, `structure`, `characters`, `worldElements`, `subplots`. Every object is closed. `readStory` accepts versions 1, 2 and 3 and answers version 3 |
| `./markdown` | `markdown(story)`: the telling under the title, the links under the telling |
| `./ncp` | `convertNcpProject(input, options)` answers `{ story, report }`. It writes `links` and never the telling |

## Rules the package keeps

1. The telling is stated by a person. Empty text and a `null` level mean nobody stated it yet.
2. An unknown version is refused with a message naming the versions accepted.
3. Ids of rows, persons and revisions never enter the document.
4. The conversion from NCP runs one way.
5. zod is a peer, so one zod builds the schema and the application's own objects.

## Not built

- `./store`: the read-only store over the studio's table.
- The studio importing this package in place of its own file.
