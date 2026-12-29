# Context

## Words, in the sense used here

| word | sense |
|---|---|
| **story format** | the file that turns a Twine story into a playable page. Also called a runtime |
| **passage** | one page of a Twine story |
| **book** | a published story: one HTML file |
| **companion** | a book that goes with a film and says where its claims come from |
| **scene** | a part of the film, from one second to another |
| **locked frame** | an `<iframe sandbox="allow-scripts">` whose page policy refuses text evaluated as code. A companion's page shows its story in one |
| **the four** | Harlowe, SugarCube, Chapbook, Snowman, the playable formats Twine carries |

## Fields

| lane | field | does not cover |
|---|---|---|
| [T1](./lanes/T1-harlowe.md) to [T4](./lanes/T4-snowman.md) | software documentation and source reading, one format each | the other formats |
| [T5](./lanes/T5-a-format-of-ours.md) | file format specification, extension and maintenance, licences | what a book should say |
| [T6](./lanes/T6-reading-beside-a-film.md) | hypervideo, interactive documentary, hypertext, paratext, multimedia learning, accessibility | the engines |
| [`measures.json`](./measures.json) | comparison in a real browser | anything not listed in it as measured |

## How sources were weighed

1. The format's own repository at a named commit, or its own guide.
2. A specification or a standard.
3. Peer-reviewed work. Each row says whether the text, the abstract or only the record was opened.
4. Forum posts were read for leads and support no claim here.

`verified` in the ledger is `true` when the source was opened and says what it is cited for, `partial` when only an excerpt of the abstract was read, and `false` when only the bibliographic record was read. No finding rests on a `false` row.

## Provenance

- One session of the model Opus 5.6 in Claude Code wrote the lanes, the measures and the synthesis, one after the other. They are separate files and not independent authors.
- The July study was the starting point. Each fact taken from it was read again at its public source. Two were corrected (T1 H1, T4).
- The measures come from an exploration kept outside this repository, in the workspace of the account that made it. The JSON file says how to repeat them.

## Neighbours

- `foundations/resource-addressing-and-terminal-hypermedia/`: links, transclusion and addresses.
- `foundations/narrative-studies-and-digital-storytelling/`: narrative theory, which T6 does not repeat.
- `foundations/production-script-and-take-records/`: how a film's scenes and takes are recorded.
- `foundations/learning-sciences-cognitive-apprenticeship/`: a stub that T6 gives sources to.
- `rispecs/film-companion/` in this repository, and `rispecs/film-companion-toolchain/` in jgwill/miadi-orchestration-kit.
