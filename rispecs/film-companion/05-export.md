# 05 Export: how this is taken up

> The pieces, their order, where each lands, and what an implementer checks before relying on a door. Phases are those of [`SPEC.md`](./SPEC.md).

## Who takes it up

| who | starts from | leaves with |
|---|---|---|
| a person who wants to see it | [`09-film-companion-mockup.html`](./09-film-companion-mockup.html), opened from a clone | an opinion on the reading, before anything is built |
| the authors of a film | [`08`](./08-pilots-and-evaluation.spec.md), the windows and claims of their film | corrected passages and readings, in their words |
| whoever builds the checks | [`03`](./03-manifest-and-graph.spec.md), checks C1 to C13, [`companion.schema.json`](./companion.schema.json) and [`examples/`](./examples/companion.json) | a manifest that passes and one that is refused |
| whoever builds the renderer | `rise://jgwill/miadi-orchestration-kit/rispecs/film-companion-toolchain/SPEC.md` | the first offline companion and its receipt |
| whoever builds the page | [`04`](./04-viewer.spec.md), the mockup, tests T1 to T7 | the viewer |
| whoever extends the connector | [`07`](./07-agent-and-connector.spec.md) | four reading tools, then the packet |

## Order of work

Each step names what exists when it ends.

1. **v4 of the Episode 583 film is watched and validated.** Done: Guillaume, 2026-12-15, verdict great [S30]. The film's sheet carries it since 2026-12-22. Jerry's own watching is awaited and recorded apart.
2. **The manifest of the 583 film**, by its authors with an agent: six windows, the concepts of table W, the readings of table C. It waits in its authors' working folder, outside the episode, by the rule "Where the files wait" of [`03`](./03-manifest-and-graph.spec.md).
3. **The checks**, C1 to C13. They land in the kit, beside the compiler that calls them (its `04`). The refused example, a shifted cue file, lands with them.
4. **The first offline companion**, built by the toolchain. It is `Rendered` when RA1 to RA7 of [`10`](./10-two-copies-and-acceptance.spec.md) hold. Its reader's folder holds the page, the reader's form, the track and the film. Its manifest, its story, the audience answer and the receipt stay with its authors. Tests T1 to T7 are run on it with the real film, in three browser engines, and with a screen reader, and OF1 to OF4 read their results.
5. **The hosted page.** The page of a book is built since 2026-12-26 ([`04`](./04-viewer.spec.md), The hosted book): it keeps its files outside the episode, so it did not wait for V13. The viewer follows, once the file door keeps a `companion/` folder back (V13). It lands in `app/chronicle`, with the frame rules I1 to I6, and passes the interface gate.
6. **The 596 companion**, with its own times and the same format. Before its manifest is written, who watched v1 is asked and recorded, and its render is hashed on the host that keeps it.
7. **The comparison** of 08, and its result written whichever way it goes.
8. **The reading tools**, then **the packet**, after the connector's capability review.

Steps 2 and 3 can run side by side. Step 4 waits on both, and on the kit's slices L1 to L3.

## Checked before it is relied on

These steps are premised on how a door behaves toward a given caller. Each is run with that caller's own sign-in, and its answer is written in [`06-source-ledger.md`](./06-source-ledger.md) with its date.

| | check | before |
|---|---|---|
| V1 | The file route gives the film by byte range to a signed-in person of the approved audience, and refuses a visitor when the episode is a community one | step 5 |
| V2 | `crypto.subtle.digest` and web storage work on a page opened from disk in Firefox. Chromium and WebKit are recorded in [`STATUS.md`](./STATUS.md) | step 4 |
| V3 | A person's agent, connected as they connect it, may read the episode's files | step 8 |
| V4 | The same agent's sign-in may contribute. An earlier session's could not [S24] | step 8, the packet |
| V5 | The render of the 596 film has the digest its sheet gives | step 6 |
| V15 | A door answers whether everyone named in a record may open a given address. The doors read so far answer for the person who asks. Until one is found, the approval record says it | an offer to a `named` audience with a source that is not public |
| V13 | For a companion not yet offered, the file door and `read_episode_file` answer a visitor, a signed-in person outside the approval and an agent as if the folder did not exist. V6 to V12, V14 and V16 to V18 are the kit's | step 5, and before any `companion/` folder is placed in an episode |

## Where it is remembered

- The row of `rispecs/README.md`, and the capability `app/film-companion` in `.miadi/capabilities.jsonl`, whose `specifications` list this folder's six specs.
- Episode 596 (miadi-chronicle://596) receives the two families in `rispecs:` once each is pushed, pinned to its commit. The entry of this one is `rise://jgwill/Miadi/rispecs/film-companion/SPEC.md`.
- The mockup is a file of this folder. It is not a deployed prototype and has no published address.

## The Return

Run when step 4 is done, and after each phase. It reads the history since this specification's commit, brings the parts up to date, runs `check_system` on [`film-companion.sysdf.json`](./film-companion.sysdf.json), and writes what is built in [`STATUS.md`](./STATUS.md).

It has not been run. One dated correction came before it, on 2026-12-22: v4 of the Episode 583 film was watched and validated by Guillaume on 2026-12-15. [`STATUS.md`](./STATUS.md) lists what changed.
