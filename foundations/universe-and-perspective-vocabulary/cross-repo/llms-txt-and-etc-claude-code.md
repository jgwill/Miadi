# jgwill/llms-txt and jgwill/etc-claude-code — "universe" survey and rename proposal

- **llms-txt**: `/workspace/repos/jgwill/llms-txt`, remote `git@github.com:jgwill/llms-txt.git` (public), branch `main`, HEAD `a66d51e`. Four untracked entries were already present (`.coaia/`, `.guillaume/`, `ep343-launcher.sh`, `tmp/`). None of them has a hit.
- **etc-claude-code**: `/etc/claude-code`, remote `git@github.com:jgwill/etc-claude-code.git` (private), branch `main`, HEAD `3693bdc`. One modified file was already present (`skills/pde-vessel-ceremony/SKILL.md`). It has no hit.
- Measured 2026-09-22. This is a proposal. Nothing in either repo was changed.
- Counts, llms-txt: "universe" 13 files, 33 line hits. World form 11 files, 32 line hits.
- Counts, etc-claude-code: "universe" 2 files, 2 line hits, both distributed copies. World form 1 file (`llms-tushell.md`, authored here), 5 lines, 9 occurrences.

Search rules (tracked files, then the same patterns over untracked files):

```bash
git grep -icE 'universe'
git grep -icE '(engineer|ceremony|story[-_ ]?engine)[-_ ]?worlds?|three[- ]worlds?'
```

Group codes follow `../inventory.md`. Groups A, C, E1 and E2 have no hits in these two repos.

## Senses

| group | sense | "universe" files / hits | world form files / hits | disposition |
|---|---|---:|---:|---|
| **B** | the three readings of one event (engineer / ceremony / story) in guidance, skills and docs, llms-txt | 10 / 29 | 10 / 30 | rename the prose now. Quoted coaia-narrative identifiers wait for coaia-narrative |
| **B** | same sense, authored in etc-claude-code (`llms-tushell.md`) | 0 / 0 | 1 / 5 | rename in etc-claude-code |
| **B** | same sense, distributed copy in etc-claude-code (`llms-rise-framework.txt:779`) | 1 / 1 | 0 / 0 | changes when the llms-txt source changes |
| **D** | a grouping of projects or directories | 1 / 1 | 0 / 0 | `domain` |
| **G** | generic English | 3 / 3 (+1 etc copy) | 0 / 0 | keep |
| **F** | dated record | 0 / 0 | 1 / 2 | keep |

### B — llms-txt, "universe"

| hits | path:line |
|---:|---|
| 9 | `llms-narrative-beats.txt:3, 15, 37, 39, 46, 51, 104, 149, 169` |
| 6 | `skills/narrative-craft/SKILL.md:5, 15, 41, 43, 62, 116` |
| 3 | `llms-polyphonic-design-review.md:226, 252, 384` |
| 3 | `docs/narrative-craft.md:3, 15, 36` |
| 2 | `llms-inquiry-6406eb37-69b1-471d-9cac-07ae69449c35.md:380, 415` |
| 2 | `llms.txt:74, 135` |
| 1 | `llms-full.txt:183` |
| 1 | `llms-rise-framework.txt:779` (copy at `/etc/claude-code/llms-rise-framework.txt:779`) |
| 1 | `docs/storytelling.md:49` |
| 1 | `docs/skills-and-companions.md:46` |

### B — llms-txt, world form

| hits | path:line |
|---:|---|
| 10 | `llms-narrative-beats.txt:4, 5, 6, 47, 48, 49, 60, 61, 62, 150` |
| 5 | `docs/narrative-craft.md:3, 17, 18, 19, 58` |
| 4 | `skills/narrative-craft/SKILL.md:18, 19, 20, 124` |
| 4 | `llms-kinship-hub-system-full.md:40, 97, 267, 408` |
| 2 | `skills/README.md:54, 268` |
| 1 | `llms.txt:74` |
| 1 | `llms-polyphonic-design-review.md:226` |
| 1 | `docs/medicine-wheel-research.md:13` |
| 1 | `docs/index.md:35` |
| 1 | `counter_articles/README.md:92` |

### B — etc-claude-code, world form

| hits | path:line |
|---:|---|
| 5 | `/etc/claude-code/llms-tushell.md:9` (5 occurrences on the line), `:16, 18, 21, 24` |

### D, G, F

| group | path:line | text |
|---|---|---|
| D | `llms-kinship-hub-system-full.md:121` | "Root of a project or universe" |
| G | `llms-creative-orientation.txt:103` (and `/etc/claude-code` copy) | Fritz's phrase for the assimilation phase: "the universe seems to cooperate" |
| G | `llms-pollution-critique-arxiv-2311.01937v1.md:30` | "a passive universe", the ontology being critiqued |
| G | `llms-inquiry-6406eb37-69b1-471d-9cac-07ae69449c35.md:90` | "Passive universe waiting to be known", same critique |
| F | `.pde/2604080828--6d54207c-9689-4323-89f2-969e20fd70e5/pde-inquiry-enrichment.md:66, 121` | "Story-Engine-World's Insight", "the Story-Engine-world" |

## Where the text is authored

| file | authored in | how it reaches agents | where to edit |
|---|---|---|---|
| `llms-rise-framework.txt`, `llms-creative-orientation.txt` (the two "universe" hits in `/etc/claude-code`) | llms-txt | `__SYNC_llms.sh`, run by the llms-txt push hook, copies the union of `__SYNC_manifest.txt` and `/etc/claude-code/guidance.txt` into `/etc/claude-code`. Both copies are byte-identical to llms-txt HEAD today. | llms-txt only. An edit in `/etc/claude-code` is overwritten by the next sync. |
| `llms-tushell.md` | jgwill/etc-claude-code, commit `5eaf163` (2026-02-28), message `jgwill/etc-claude-code#2`. That issue is open and titled "llms-tushell.md". The draft is at `/a/src/_sessiondata/bdb108b4-bd67-426f-9899-125cd5438551/proposed/llms-tushell.md`. | Read from `/etc/claude-code`. No reference to it in `/etc/claude-code/CLAUDE.md` or any skill there (grep: none). | `/etc/claude-code`. It is in neither `__SYNC_manifest.txt` nor `guidance.txt`, and llms-txt has never had it (`git log --all -- '*tushell*'` is empty), so no sync touches it. |
| `llms-narrative-beats.txt` | llms-txt | Not distributed to `/etc/claude-code`. avadisabelle/coaia-narrative pins llms-txt as its `llms/` submodule at `d38b477`. `scripts/consolidate-guidance.js:40` compiles this file into `generated-llm-guidance.ts`, which the MCP server returns as `LLM_GUIDANCE` (`src/tool-handlers.ts:13`). The pinned copy is identical to HEAD (`git diff d38b477 HEAD -- llms-narrative-beats.txt` is empty). | llms-txt, then bump the coaia-narrative submodule and rebuild. |
| every other llms-txt hit | llms-txt | The public site `llms.jgwill.com` (CNAME) and repo readers. `skills/` is published through GitHub Pages (commit `b1304fc`). | llms-txt |

Other byte-identical copies of `llms-tushell.md` on this host (md5 `8e38bd6c…`):

- `/workspace/repos/jgwill/etc-claude-code/llms-tushell.md`, a second checkout of the same repo at `3693bdc`
- `/workspace/repos/miadisabelle/mia-etc-claude-code/llms-tushell.md`, a fork at `8b412b1`
- `/a/src/_sessiondata/bdb108b4-bd67-426f-9899-125cd5438551/proposed/llms-tushell.md`, the 2026-02-28 draft

The file condenses the Tushell persona. Its lines 9 and 16 repeat `/workspace/TUSHELL.md:14` and `:33`, which is imported into every `/workspace` session (see `workspace-root.md`).

## Proposed renames

The values `engineer`, `ceremony`, `story_engine` stay (`../synthesis.md` D1). Line numbers are llms-txt unless the path starts with `/etc`.

| # | current | proposed | where (path:line) | kind | note |
|---|---|---|---|---|---|
| 1 | "three archetypal universes", and where it follows, ": engineer-world, ceremony-world, and story-engine-world" | "three perspectives", and "the engineer, ceremony and story perspectives" | `llms-narrative-beats.txt:3`, `llms.txt:74`, `docs/narrative-craft.md:3`, `llms-polyphonic-design-review.md:252, 384`, `skills/narrative-craft/SKILL.md:4-5` | guidance prose, skill description | |
| 2 | "### Three Archetypal Universes" | "### Three Perspectives" | `skills/narrative-craft/SKILL.md:15` | skill text | |
| 3 | "Engineer-world", "Ceremony-world", "Story-engine-world" as labels | "Engineer perspective", "Ceremony perspective", "Story perspective" | `llms-narrative-beats.txt:4-6, 60-62`, `skills/narrative-craft/SKILL.md:18-20`, `docs/narrative-craft.md:17-19` | guidance prose | the descriptions after each label stay |
| 4 | "across the three universes", "multi-universe documentation", "how all three universes experienced this moment", "Ignoring the three universes", "across three universes" | "from the three perspectives", "documentation from more than one perspective", "how the moment reads from each of the three perspectives", "Ignoring the three perspectives", "from three perspectives" | `llms-narrative-beats.txt:37, 39, 51, 149, 169`, `skills/narrative-craft/SKILL.md:43, 62, 116`, `llms-inquiry-6406eb37-….md:380, 415`, `docs/skills-and-companions.md:46` | guidance prose, skill text | |
| 5 | parameter `universes` with values `"engineer-world"`, `"ceremony-world"`, `"story-engine-world"`, and the field names "Universes" and "Act + Prose + Universes + Lessons" | unchanged until coaia-narrative reads a new key. Then `perspectives` with values `engineer`, `ceremony`, `story_engine`, plus one line saying `universes` is still read | `llms-narrative-beats.txt:15, 46-49, 104, 150`, `skills/narrative-craft/SKILL.md:41`, `docs/narrative-craft.md:36` | identifier quoted in guidance | coaia-narrative writes `universes: ['engineer-world', 'ceremony-world', 'story-engine-world']` (`handlers/issues-event-handler.ts:335`, `handlers/push-event-handler.ts:290`, `handlers/story-engine-world-generator.ts:97`) and reads it (`cli.ts:421`, `markdown-export.ts:188`). Guidance must not name a key the tool rejects. |
| 6 | table header `\| Universe \| Perspective \| What It Captures \|` | `\| Perspective \| Reading \| What It Captures \|` | `docs/narrative-craft.md:15` | docs prose | |
| 7 | "three-universe validation (Mia/Miette/Ava)" | delete the phrase | `llms.txt:135` | guidance index | Stale claim, not a rename. `llms-structural-thinking.txt` has been a 39-line index with no such section since `6b8a99b` (2026-03-07). Commit `fda14d4` (2026-03-30) removed the same phrase from `llms-full.txt` and left this one. |
| 8 | "Three-Universe Model (Engineer/Ceremony/StoryEngine)" | "Three-Perspective Model (Engineer/Ceremony/StoryEngine)" | `llms-full.txt:183` | index prose describing Narintel (docs.narintel.jgwill.com) | Change when Narintel renames, or now with "(named Three-Universe Model in that repo)". |
| 9 | "Three-Universe Analysis" | "Three-Perspective Analysis" | `docs/storytelling.md:49` | docs prose | |
| 10 | "ceremony-world as distinct epistemic universe" | "the ceremony perspective as a distinct way of knowing" | `llms-polyphonic-design-review.md:226` | guidance prose | |
| 11 | "ceremony-world work", "ceremony-world beats", "Ceremony-world or story-world work", "ceremony-world history", "ceremony-world records", "Ceremony-world perspective in beats" | "ceremony-perspective work", "beats read from the ceremony perspective", "ceremony or story work", "ceremony history", "ceremony records", "The ceremony perspective in beats" | `llms-kinship-hub-system-full.md:40, 97, 267, 408`, `docs/narrative-craft.md:58`, `skills/narrative-craft/SKILL.md:124` | guidance prose, skill text | |
| 12 | "across engineer, ceremony, and story-engine worlds", "Story across three worlds" | "from the engineer, ceremony, and story perspectives", "Story from three perspectives" | `docs/index.md:35`, `skills/README.md:54, 268`, `counter_articles/README.md:92` | index prose | |
| 13 | "the Engineer-world's precision with the Ceremony-world's relational accountability" | "the engineer perspective's precision with the ceremony perspective's relational accountability" | `docs/medicine-wheel-research.md:13` | docs prose | |
| 14 | "universe cards" | "perspective cards" | `llms-rise-framework.txt:779` | guidance prose (worked example) | The example quotes Narrative Lattice Weaver commit `cc73aec`. Its component is `UniverseCard` (`/workspace/repos/miadisabelle/4079da9d-0353-4926-b465-993b8c94712d-Narrative-Lattice-Weaver-251213-cuddly-dancing-sloth/components/UniverseCard.tsx`). Change it with that app, or keep it as a quoted example. It reaches `/etc/claude-code` through the sync. |
| 15 | "Root of a project or universe" | "Root of a project or domain" | `llms-kinship-hub-system-full.md:121` | guidance prose | group D |
| 16 | "Tushell bridges **Engineer-world precision** with **Ceremony-world sacred relationships**. … existing simultaneously in the Engineer-world, the Ceremony-world, and the Story-Engine-world." | "Tushell bridges **the engineer perspective's precision** with **the ceremony perspective's sacred relationships**. … reading each event from the engineer, ceremony and story perspectives at once." | `/etc/claude-code/llms-tushell.md:9` | guidance prose | Edit in etc-claude-code, together with `/workspace/TUSHELL.md:14`. |
| 17 | "## Three-World Consciousness" | "## Three Perspectives on One Event" | `/etc/claude-code/llms-tushell.md:16` | guidance prose | Alternative if William wants to keep the consciousness wording: "Three-Perspective Awareness". Do not use "Three-Eyed Seeing" (`../synthesis.md` R1). |
| 18 | "### 🔧 Engineer-World", "### 🕯️ Ceremony-World", "### 📖 Story-Engine-World" | "### 🔧 Engineer Perspective", "### 🕯️ Ceremony Perspective", "### 📖 Story Perspective" | `/etc/claude-code/llms-tushell.md:18, 21, 24` | guidance prose | |

## K'é and Hózhó

None in llms-txt (tracked and untracked files) and none in `/etc/claude-code`. The scan matched K'é with straight, curly and modifier apostrophes, `K&apos;é`, `Hózh` and `Hozho`.

For William's ruling, one nearby item from `../synthesis.md` R1 (Two-Eyed Seeing, not K'é or Hózhó): `/etc/claude-code/llms-tushell.md:22` lists "Two-Eyed Seeing (Etuaptmumk)" as a trait of the ceremony world, and `:29-30` defines it as "two lenses … analytical precision AND relational wisdom". Neither line names the three perspectives Two-Eyed Seeing, but both sit in the section being renamed. No proposal is made here.

## Keep

- G: `llms-creative-orientation.txt:103` and its `/etc/claude-code` copy. This is Fritz's own phrase and ordinary English.
- G: `llms-pollution-critique-arxiv-2311.01937v1.md:30` and `llms-inquiry-6406eb37-….md:90`. "Passive universe" names the Western ontology the files critique.
- F: `.pde/2604080828--6d54207c-…/pde-inquiry-enrichment.md:66, 121`. This is a dated PDE record.
- The coaia-narrative identifiers in row 5, until coaia-narrative changes.

## Order

1. **llms-txt prose (rows 1–4, 6, 7, 9–13, 15): before any code rename.** This is step 1 of the migration order in `../synthesis.md`. Keep the line count of `llms-narrative-beats.txt` lines 1–99 stable, because `llms-polyphonic-design-review.md:226, 252` cite its line ranges (3–6, 33–99).
2. **`llms-tushell.md` (rows 16–18): in the same pass as `/workspace/TUSHELL.md`**, so the condensed persona and the full persona agree. Commit and push in etc-claude-code. The fork miadisabelle/mia-etc-claude-code follows by whatever syncs it (not verified).
3. **`llms-rise-framework.txt:779` (row 14): llms-txt edit.** It arrives in `/etc/claude-code` at the next llms-txt push. Low priority.
4. **Quoted identifiers (row 5): after coaia-narrative writes the new key and still reads `universes`** (synthesis step 4). Then edit llms-txt, bump coaia-narrative's `llms/` submodule from `d38b477`, run `scripts/consolidate-guidance.js`, and publish. Until that bump, the MCP server serves the old text whatever llms-txt says, because the submodule is pinned.
5. **`llms-full.txt:183` (row 8): when Narintel renames.**

## Unverified

- Hosts other than this one were not searched for other copies of `llms-tushell.md`.
- How miadisabelle/mia-etc-claude-code receives changes from jgwill/etc-claude-code.
- Whether `UniverseCard` is still the component name upstream in Narrative Lattice Weaver. Only the local clone was read.
- Whether coaia-narrative's published npm package matches its local `generated-llm-guidance.ts`.
