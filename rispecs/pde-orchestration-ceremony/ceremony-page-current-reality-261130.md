# The ceremony page of a decomposition: what it does, and the relation it lacks

Current reality of `/pde/<uuid>/ceremony`, measured on 2026-11-30 by the factory mail seat (session c06e9b53) for jgwill/Miadi#1149. Guillaume, the same morning, showing the page for the decomposition `1952aebc`: "document that page that is interesting to relate ceremony / session and PDE which we lack and will need to act on getting there".

![The page as Guillaume saw it, 2026-11-30](./ceremony-page-261130.jpg)

## What the page does

1. **The page.** `app/pde/[uuid]/ceremony/page.tsx` shows one card, "Ceremony Perspectives", with the line "Consuming the tree harvests its artifacts, composes three perspectives and records them" and a button, "Consume the tree".
   - It was added for jgwill/Miadi#286 (`29fd062f`).
   - Since jgwill/Miadi#712, nothing is written until the person clicks.
2. **The route.** The button posts `{ pde_id }` to `POST /api/pde/consume` (`app/api/pde/consume/route.ts`), which needs writer access. It then:
   - resolves the uuid through `lib/pde/fs-store.ts`, so a decomposition in any scanned `.pde` root is found: an episode's `.pde/` in the chronicle, or a workspace of `config/stc-workspaces.json`;
   - reads the tree and checks its lineage (`lib/pde/tree-reader.ts`: one `session_id` shared by root and children);
   - harvests the files of each folder.
3. **The three perspectives** (`lib/pde/ceremony-composer.ts`):
   - **Engineer:** file counts, the tree, the engine and model.
   - **Ceremony:** five fixed phases (Invocation, Unfold, Gather, Compose, Archive) and the participants "Tree reader, decomposer, composer, archivist", written into the code.
   - **Story:** three acts filled with the number of children.

   All three are templates filled with counts and the first 8 characters of ids. No model is called. The medicine wheel is not called either, though the spec's Phase 4 said "via medicine-wheel perspective engine".
4. **The record.** The result is stored in Redis as `pde:consumed:<session_id>` (`lib/pde/redis-schema.ts`). On 2026-11-30 the Redis at 127.0.0.1:6336 held 0 such keys. The export to a gist is a stub that only logs (`exportToMinoGist`).

## What "ceremony" and "session" mean there

- **"Ceremony" is a word in a template.** No ceremony of the medicine wheel (`miadi-ceremony://<uuid>`), no talking circle and no episode is read or written.
- **"Session" is the decomposing engine's own session:** `meta.json`'s `session_id`, the session miaco opened to decompose. It is not:
  - the session that asked for the decomposition;
  - the sessions that act on it;
  - the person's session in a ceremony.

## The relation it lacks, shown on today's case

`miadi-pde:1952aebc-c099-4c5e-bc07-28eee13ee3e0` has these relations, and none of them is recorded on the decomposition or on a ceremony:

| relation | who | where it is recorded today |
|---|---|---|
| asked for it | Guillaume, through the factory mail seat (session c06e9b53) | the chronicle's mail record, in prose |
| made it | miaco's engine session `b55135f6` (claude, opus), settle pass included | `meta.json` `session_id` |
| nested under | `a458bd77`, the RS1 request | `meta.json` `parent` |
| acts on it | the review session `t8-code-rs1-review-relations-2611300916` | its brief, in prose |
| serves | Episode 583 (miadi-chronicle://583) and its circle, where RS1 is decided | nowhere |

The session inventory (`/home/mia/workspace/.mino/session-inventory/SCHEMA.md`, field `pde`, and `ceremonial_relations[]`) relates a session to a decomposition and to ceremonies, from the session's own record. It is the only side where the relation exists. A decomposition cannot be found from the circle where it was discussed. A ceremony cannot be found from the decomposition it acted on.

## What would close it (proposed, tracked in jgwill/Miadi#1149)

1. **A decomposition names its ceremonies and sessions.**
   - `ceremonies[]`: each with its address, its relation, and "the description of a relation a session has with a ceremony", in Guillaume's words in the dance of 2026-11-29 (19:13). He adds: "I'm not expecting the factory will do it automatically, but will need to be capable of wiring up a ceremony and its sessions". Who writes the description stays open and is recorded. An earlier version of this page said "written by a person or a session, not computed", which was Iggy's wording in jgwill/Miadi#1132, not his (verification-2611300936 in the chronicle's Decomposition Day folder).
   - `asked_by`: the session that asked.
   - `acted_on_by[]`: the sessions and missions that act on it.

   Through miaco's `--meta` today. Later, as a first-class option of miaco (jgwill/mia-code), beside `--child-kind lane --mission`.
2. **Consuming happens in a ceremony.** `POST /api/pde/consume` takes a ceremony, and writes the perspectives as beats in it, each with `origin.pde` and `origin.session`. This is the same origin a turn gains in step A7 of jgwill/Miadi#1124.
3. **The perspectives are composed, or say what they are.** Either composed by an engine, as Phase 4 of `pde-orchestration-ceremony.rispec.md` intended, or the page says plainly that they are templates.
4. **Both directions are navigable.** `/pde/<uuid>` lists its ceremonies and sessions, a ceremony lists its decompositions, and a session's record lists both. This is the navigation Episode 583's plan asks for, "from a session on screen to its ceremonies".

## Sources

- `app/pde/[uuid]/ceremony/page.tsx`, `app/api/pde/consume/route.ts`, `lib/pde/ceremony-composer.ts`, `lib/pde/redis-schema.ts`, `lib/pde/fs-store.ts`, `lib/pde/tree-reader.ts`, as of `origin/main` on 2026-11-30.
- `pde-orchestration-ceremony.rispec.md` in this folder: Phase 4, Phase 5, and "Specification: Miadi Consume Route".
- jgwill/Miadi#285, #286, #712, #1081, #1124, #1132, #1149; jgwill/miadi-orchestration-kit#175.
