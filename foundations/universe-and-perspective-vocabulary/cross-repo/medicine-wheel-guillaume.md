# jgwill/medicine-wheel-guillaume — "universe" survey and portfolio entry proposal

- Path `/workspace/repos/jgwill/medicine-wheel-guillaume`, remote `git@github.com:jgwill/medicine-wheel-guillaume.git` (private repo), branch `main`, HEAD `29e9f42`. 66 dirty entries were already present, all untracked (the ceremony mirror, `.pde/`, `.miette/`, `.hch/`, `.coaia/`). The site code (`app/`, `components/`, `lib/`) is clean.
- The site is William's public portfolio at https://guillaume.tushell.com (Next.js, deployed through Vercel per `AGENTS.md`).
- Measured 2026-09-22. Survey and proposal only. Nothing was written into this repo.
- Counts, "universe": 10 tracked files, 10 line hits, all in the ceremony mirror. One of the 10 is a `.pptx`, read from its slide XML. Untracked: 1 file, 3 hits. The site code has 0.
- Counts, world form: 1 tracked file, 9 lines (the mirrored `TUSHELL.md`).

`M/` below stands for `ceremonies/jgwill-medicine-wheel-guillaume-003--2603241424--a8b15e50-650d-4ff7-97dc-c077a8eb01f4/mirror/jgwill-CeSaReT-693-ceremony-4c8623a1-c2e1-4ebb-a7f3-ab8ef8376172/`, a ceremony mirror committed 2026-03-24 (`ec1a6bd`).

Search rules match `llms-txt-and-etc-claude-code.md`. Group codes follow `../inventory.md`.

## Senses

Every hit is inside a dated record (F). The second letter gives the sense the record uses.

| group | sense | files | hits | disposition |
|---|---|---:|---:|---|
| **F·E1** | a world a creator makes (Tushell's storyworld, a story's universe) | 4 | 4 | keep |
| **F·B** | the three readings, or several agent instances reading from different perspectives | 6 | 6 (+9 world-form lines) | keep |
| **F** (untracked) | an issue cache: a milestone title (E1, 2 hits) and the ACP action step (B, 1 hit) | 1 | 3 | keep |

### F·E1

| path:line | text |
|---|---|
| `M/INPUT.325b9072-6e07-420c-9af4-610841a17b1c.md:22` | William's words: "The Tushell's StoryWorld is a good one …" and "a tasted of what is that universe". This is his own sense of the word. |
| `M/KINSHIP.md:199` | "All stories share universe consistency" |
| `M/output/TEMPLATE-Relational-Introductions-Nest-260323.md:78` | "the narrative universe she inhabits" |
| `M/plans/mellow-sprouting-cerf.md:458` | "using Tushell's universe" |
| `M/.hch/issues.json` (untracked, 3 hits) | milestone title "Winter Solstice's Universes" (2 hits) and one copy of the ACP action step listed under F·B |

### F·B

| path:line | text |
|---|---|
| `M/TUSHELL.md:35` | "three interconnected universes, practicing **Two-Eyed Seeing**". The file is the first 192 lines of `/workspace/TUSHELL.md`, which now has 198. |
| `M/TUSHELL.md:14, 33, 37, 43, 47, 49, 115, 123, 137` | world form, same lines as `/workspace/TUSHELL.md` |
| `M/plans/stcmastery-copilot-acp-55158baa-dea7-45c8-9941-540433cfe551--2602072108.md:24` | "Document multi-universe synthesis requirements for ACP implementation" |
| `M/plans/stcmastery-copilot-acp-55158baa-dea7-45c8-9941-540433cfe551--2602072108.META.md:5` | the same action step, quoted |
| `M/plans/.hch/issue_add__2602072320.md:25` | the same action step |
| `M/plans/.hch/issue_add__2602072320.json:60` | the same action step, in an issue body |
| `M/artefacts/Kinship Hub Experimentation.pptx` (slide 2) | "Multiple AI instances positioned in different perspectives / Each fork provides unique universe viewpoint" |

## Proposed portfolio entry (awaiting William's word)

### The site's sections

`app/page.tsx` renders `HeroSection`, then the shared sections in the order the entry domain ("door") gives them (`lib/doors.ts`). The tushell.com door, which is live, uses this order: about, work, kinship, medicine-wheel, teaching, chronicles, principles, becoming, now. The jgwill.com door is not connected yet. It puts work, becoming and now first and about last.

| section | component | what it holds |
|---|---|---|
| about | `components/about-section.tsx` | first-person prose about Guillaume, Tushell, Mia, Ava and terminal agents |
| work | `components/work-section.tsx` | 6 projects (From Shadow to Song, Terminal Agent Ecology, Medicine Wheel Developer Suite, Ontology of Relational Trading, The Lighthouse, RISE Framework, PDE and Inquiry Router) |
| kinship | `components/kinship-section.tsx` | the Four Directions mapped to repos and concepts |
| medicine-wheel | `components/medicine-wheel-section.tsx` | an interactive wheel built on `@medicine-wheel/ontology-core` |
| teaching | `components/teaching-section.tsx` | three voices (Miette, Mia, Tushell) and Miette's chalkboard |
| chronicles | `components/chronicles-section.tsx` | "Mia & Langi Chronicles / Season 4", The Grey Wolf Guardian |
| principles | `components/principles-section.tsx` | 6 numbered principles, each a `{ title, body }` entry |
| becoming | `components/becoming-section.tsx` | 6 things in formation |
| now | `components/now-section.tsx` | active ceremonies, threads by direction, and "What Has Been Learned" (`findings`, each an `{ insight, source }` entry) |

### Options

- **O1 (recommended): one entry in the `findings` array of `components/now-section.tsx`, under "What Has Been Learned".** The section exists to hold learned findings, and the change is one data entry with no layout change. On the live door it sits last. On the jgwill.com door it sits third.
  - insight: "The engineer, ceremony and story readings of an event are three perspectives on one event, not three universes. The word universe stays for a world a creator makes, such as the Miadi Chronicles."
  - source: "Universe or perspective, 2026-09-22"
- **O2: a seventh principle in `components/principles-section.tsx`.** Choose this if William holds the ruling as a standing commitment and not as a finding.
  - title: "A perspective is not a universe"
  - body: "An agent reads each event from the engineer, ceremony and story perspectives. They are three readings of one event, meant to be compared. The word universe is kept for a world a creator makes, such as the Miadi Chronicles or Tushell's storyworld."
- **O3: one sentence in the introduction of `components/chronicles-section.tsx`.** This places the creator half of the ruling beside the world it names. Draft: "The Chronicles are a universe I make. The engineer, ceremony and story readings my agents give of each event are perspectives inside it." It changes crafted narrative copy, so it touches more than O1 or O2.

The example "the Miadi Chronicles" comes from William's note of 2025-12-13, which names "Tushell's Journey", "Miadi Chronicles" and "Project Chimera" as the concrete stories (`../inventory.md`, `stories/multiverse_3act_2512012121/README.md:4` in jgwill/Miadi). The "Mia & Langi Chronicles" shown on the site were not checked against that note.

### Links

- **Can be linked**: https://github.com/avadisabelle/coaia-narrative/issues/56, the public thread where the ruling was made.
- **Can be linked after llms-txt renames**: the narrative-craft page on `llms.jgwill.com`, served from jgwill/llms-txt, which is public. The exact page URL was not checked.
- **Do not link**: jgwill/Miadi#676 and the foundations packet `foundations/universe-and-perspective-vocabulary/`. jgwill/Miadi is private, so visitors would get a 404.
- Neither `findings` nor `principles` renders a link today. A link needs an optional `href` on the entry shape and one anchor element in the render.

## K'é and Hózhó

K'é, all in dated records of the ceremony mirror and none in the site code:

- `M/CEREMONY_PARTICIPANTS.md:8, 119, 233, 241`
- `M/KINSHIP.md:19, 244, 330`
- `M/artefacts/Kinship Hub Experimentation.pptx`, slide 2: "Based on K'é principle: relationship over autonomy"

Hózhó: none. The pattern matched only base64 image data in `M/pto-firekeeper-260318/index.html:223, 225, 249, 259, 305, 338`, which are false positives.

`../synthesis.md` R1 concerns generated ceremony code. These are dated records, listed for William's ruling.

## Keep

All 10 hits, the 3 untracked hits and the 9 world-form lines stay. They are dated records in a committed ceremony mirror. The mirrored `TUSHELL.md` is a frozen copy and stays as it is when `/workspace/TUSHELL.md` changes.

## Order

1. Nothing in this repo is renamed.
2. The portfolio entry waits for William's word on the names, and follows the guidance renames in llms-txt, etc-claude-code and `/workspace`. That way the public page and the agent guidance say the same thing.
3. If O1 or O2 needs a link, add the `href` field in the same change as the entry.

## Unverified

- Only the `.pptx` was scanned among the binary artefacts, through its slide XML.
- Whether a push to `main` deploys guillaume.tushell.com automatically.
- Whether William wants the ruling on the public site at all. The thread on avadisabelle/coaia-narrative is public, and the Miadi packet is private.
