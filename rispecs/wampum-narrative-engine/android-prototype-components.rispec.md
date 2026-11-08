# Wampum Narrative (Android prototype) — the components as built, for rebuilding on the web

**Kind:** RISE specification and kin, reverse-engineered from a built prototype (2026-10-21)
**Derived from:** `guillaumedescoteauxisabelle/miadi-episode-057-wampum-app-260617-8191ee2493f745239e65d0e7194b45ed`, commit `16e0c73` (2026-06-18), Kotlin / Jetpack Compose, made by William in Google AI Studio on 2026-06-17
**Prototype addresses:** published: none on record. Editing: `https://aistudio.google.com/apps/a2fd2c88-8531-4497-a084-ac9667eccd44`
**Held by:** Episode 57, `miadi-chronicle:57` (relation `specifies`)
**First consumer:** Episode 560, the Author's Desk (`@miadi/authors-desk`, the desk on :3335 at `/ncp/desk/<episode>`)
**Asked for by:** William, on the design page "Threads to Scenes at the Desk", comment thread `a1e606c6`, 2026-10-21: "make sure that we draft some specification to actually recreate these components elsewhere"
**Walks beside:** `android-presentation-app.spec.md` (written 2026-06-16, before the build, and describing the place-anchored reader that was wanted). This file describes what was built.

---

## Desired Outcome Definition

**What we are creating:** a set of web components, each rebuilt from a component the Android prototype actually
built, so that a person writing at the Author's Desk can see a belt, read an anchor from several positions at once,
keep a commitment as renewable state, read the foundation the belt rests on, and weave their own belt, without any
of these components authoring a meaning that belongs to people.

**How we will know it is achieved:**
- Every component the prototype built has a line in this file: carried as built, carried with a change, or not
  carried, with the reason.
- Each carried component names the package type it renders and the surface it lands on first.
- An agent that has never seen the Kotlin source can rebuild each carried component from its section alone.
- The desk rebuilds the loom, the parallel readings and the commitment log over `@miadi/wampum-narrative-engine`
  types, and no rebuilt component ships a preset belt, a preset reading or a preset place.

**Why it is valuable:** the prototype is where William first saw the belt as an interface: beads he could tap,
readings standing side by side, a bond that tarnishes. That experience exists only in an Android app no one else
can run. Rebuilt on the web, it becomes part of the desk where his fiction is written.

## Structural Tension

**Current reality.** The prototype is a five-tab Android app with all data hard-coded in `WampumModels.kt`: four
historical belts (Kaswentha, Hiawatha, Dish with One Spoon, Covenant Chain) with approximated notations, six
anchors whose readings were written by the generator in the voices of an Elder, a Host Nation Envoy, a Guest
Envoy, an Observer, Mia and Miette, and four simulated treaty sites that switch the active belt. Its sandbox lets
anyone paint beads and pin anchors, and it writes an Elder reading on every pin. On the web side, the engine,
the bridge and the beacon are published (`@miadi/wampum-narrative-engine`, `@miadi/ncp-wampum-bridge`,
`@miadi/foundations-wampum-narrative-engine`), and the desk already runs a crossing and shows the belt it makes
(jgwill/Miadi `bd9eaa18`). The web has no loom you can weave, no parallel reading view and no commitment view.

**Desired state.** The desk carries the prototype's interface over the engine's types: a loom the author weaves for
their own belt, anchors whose readings come from registered positions and stay empty where no one has standing to
fill them, a commitment log renewed only by its signatories, and the foundation read from the beacon with its
governance notice.

**What moves it.** Each component below is rebuilt where the desk already has the data. The order follows what the
desk holds today: the belt from its crossing first, then readings, then the commitment, then the editor.

---

## Screens (as built)

The app shell has a top bar ("Wampum Narrative", "Episode 057 - Non-linear Academic Station", a settings button) and
five bottom tabs. A place banner, "Connected to Site: … (Belt active: …)", shows while location simulation is on.

| tab | as built | rebuilt as |
|---|---|---|
| Bead Room (the Belt Room in code) | belt selector, loom, commitment log, parallel perspectives, polish dialog | the desk's Belt panel: `BeltLoom`, `AnchorReadings`, `CommitmentView` |
| Oral Journal | record, transcribe with Gemini, review, save to a local vault with coordinates | not rebuilt: the phone-capture page and its takes already are this journal (see `OralJournal`) |
| Land GPS | simulated treaty-site presets, custom coordinates, decorative compass | not rebuilt as place: the episode is the place (see `PlaceBinding`) |
| School | the four academic fields; a toggle to the Component Sandbox | the desk's Backstage: `FieldReader`; the sandbox components below |
| Dialogue | chat with Gemini voiced as Mia and Miette | not rebuilt as chat: the desk's agent suggestions (see `DialogueLounge`) |

## Components

Each component has three parts: **As built** (what the Kotlin does), **Intent** (what it was reaching for), and
**Rebuild** (what the web component does, and where).

### BeltLoom

**As built.** `WampumBeltLoom` draws the belt as a grid of boxes, horizontally scrollable, 4dp gaps. Each cell
reads `notation[row * width + col]` and defaults to `W`. Cells are 18 × 12dp with 3dp corners. `P` cells are filled
with the theme's "QuahogDeepPurple", which renders as dark green `#386A20`; every other cell is `#F0F1E9`. Each cell
has a centred 3dp hole. An anchor cell has a 1dp cyan border, the selected anchor a 2dp border, and only anchor
cells are tappable. A caption above the loom reads "Haas Network: beads (nodes) + sinew (links)", but nothing draws
links.

**Intent.** The belt is something you read with your eyes and your hands: a field of beads where some places
answer when touched.

**Rebuild.**
- **Data:** a `Belt` from `@miadi/wampum-narrative-engine`: `notation` (`rows`, `columns`, `cells` of `W`/`P`) and
  `anchors` placed at `(row, col)`. Use `notationRows()` to lay out rows and `anchorAt()` to find an anchor.
- **Behavior:** clicking or pressing Enter on an anchor bead selects it, and `AnchorReadings` shows its readings.
  A bead without an anchor is not interactive. Keyboard focus moves bead to bead along a row. An unwoven field
  (`isWoven()` false) renders all beads as white shell with a caption: "Unwoven. A weave is authored, never
  derived." No sinew lines are drawn, because a belt asserts no order between its anchors (`@miadi/ncp-wampum-bridge`,
  `beltLayout`).
- **Styling:** `W` is white shell (a warm off-white); `P` is quahog purple (a deep violet), not the prototype's green.
  Beads are wider than tall (3 : 2), with a small centred hole, rounded corners, and a fixed gap. Anchor beads have a
  thin outline; the selected one a thicker outline. Colours come from tokens with dark-mode values.
- **Layout:** sits beside the crossing report on the desk's Belt panel. It scrolls horizontally on narrow screens
  and never rescales beads below a readable size.
- **First surface:** the desk's Belt panel, showing the belt from `<episode>/desk/<author>.crossing.json`.

### BeltSelector

**As built.** A row of pill buttons, one per preset belt; selecting one also selects its first anchor.

**Intent.** Move between belts without leaving the loom.

**Rebuild.** Lists only the belts the episode holds: the desk's crossing belts, and a belt the author has woven.
Selecting keeps the anchor if the new belt has one with the same id, otherwise selects none. **Not carried:** the
four preset historical belts (see *Not carried forward*).

### AnchorReadings (the Parallel Perspectives card)

**As built.** For the selected anchor, a vertical list of cards, one per reading, joined to a fixed list of six
perspectives (ELDER, HOST, GUEST, OBSERVER, MIA, MIETTE). Each card shows an avatar letter (🧠 and 🌸 for the two AI
positions), the label, the register ("Sacred Register", "Territorial Register", …) and the reading. The Mia and
Miette cards carry the notice: "⚠️ Decolonial Consent Boundary: This is a Western algorithmic analysis of the loom.
Explicitly not community testimony or sacred authority." The sandbox's "Multi-Perspective" view offers "Parallel
Two Row Register Stream" and "Single Lens Unified Reading". Both render as a vertical list.

**Intent.** The Two Row: positions stand side by side, each co-valid, none ranked above the other.

**Rebuild.**
- **Data:** `NarrativeAnchor.readings` (position id → reading) and a `PerspectiveRegistry` from `createRegistry()`.
  A position has `id`, `display`, `stance`, `register` (`relational`, `analytic`, `narrative`, `sacred`) and
  `consent_required`.
- **Behavior:** readings render **side by side** as columns, one per position that holds a reading, in registry
  order, which is the layout the prototype named but did not draw. Below a readable width the columns stack, and a
  caption states that the order is not a ranking. "Focus" on one position re-presents the anchor through that
  position alone. It does not filter the others out of the record. A registered position with no reading shows an
  empty column with "No reading. Nobody with standing has written one." A machine-written reading carries the
  prototype's notice, in plain words, and is placed after the relational positions. A position for which
  `mayGenerateInto()` is false is never generated into, and the component shows the refusal rather than hiding the
  position.
- **First surface:** the desk's Belt panel, under the loom. In the desk's demonstration the belt's anchors hold no
  readings yet, so the component first shows empty columns and the registry the work has registered.
- **Not carried:** the preset readings. See *Not carried forward*.

### CommitmentView (the Covenant Commitment Log)

**As built.** A card with "Alliance ID", "Signatories" (a single string), "Status" (Active Protocol, Renewed Bond,
Under Review, with a coloured dot) and "Last Polished". Under Review shows "⚠️ COVENANT TARNISHED: … silver covenants
decay and blacken over time unless re-polished at the council fire." and a button that opens a dialog. Typing any
words and pressing "Renew Alliance" sets the status to Renewed Bond, stamps the time, and writes a journal entry
"Polished the Chain: {belt}".

**Intent.** A bond is not signed and filed. It is kept alive by being renewed, and a belt shows whether it has been.

**Rebuild.**
- **Data:** `CommitmentLog` from the engine: `signatories: string[]`, `witnesses?`, `status` (`active`,
  `under_review`, `renewed_bond`), `note?`, `last_affirmed?`. A belt with no commitment shows "No commitment. A belt
  gains one only when somebody names its signatories."
- **Behavior:** shows the signatories and witnesses as names, the status in words, and the time since
  `last_affirmed` as a plain duration. Renewal (`polishTheChain`) is offered only to a signed-in person named among
  the signatories, records who renewed and when, and needs no ritual text. Calling a bond under review
  (`callUnderReview`) asks for the reason as a note. No animation of tarnish.
- **Not carried:** the one-tap renewal of a historical treaty's bond and the tarnish-scrubbing sandbox. See
  *Not carried forward*.

### BeadLoomEditor (the sandbox's "Bead Loom")

**As built.** Sliders for columns (10–30) and rows (3–9), a field seeded with a diagonal pattern, a tap that flips a
bead `W`↔`P` and selects it, a brush selector that is never read, a "Pin Decolonial Anchor at this Node" button that
adds an anchor with hard-coded ELDER and MIA readings, and a "2D NOTATION STRINGS" output with copy. State is local
and lost on leaving.

**Intent.** The person makes the pattern. A belt is woven by someone, and the weave can be written down and
carried.

**Rebuild.**
- **For whom:** the author, for **their own** belt at the desk, which is the authored `notation` the bridge accepts
  (`projectNarrative(narrative, { notation })`). Never offered on a belt the author did not make.
- **Behavior:** starts from `blankNotation(rows, columns)` (all white shell), never from a seeded pattern. A click
  or Space sets the active bead kind (`setCell`), and the brush is the active kind. Rows and columns are chosen
  before the first bead and kept after it. The notation records `authored_by` (the signed-in person) and
  `authored_at`. Placing an anchor asks only for a title. It writes no reading. Each save goes through the desk's
  revision guard, and the previous weave is kept.
- **Output:** the notation as rows of `W`/`P`, one line per row, copyable.
- **Known limit:** the bridge places beats row-major even under an authored notation, so a woven shape does not
  decide where beats land (Episode 57, `crossings/ep120-plot-threads/README.md`, correction). Placement by moment is
  held for jgwill/Miadi#438.

### FieldReader (School, "Concept Grounding")

**As built.** Four field chips (Material Rhetoric & Nonlinear Hypertext, Treaty & Relational Governance,
Perspectival Narratology & Prompt-Layering, Indigenous Data Sovereignty & Cultural Protocol). Each opens an article
card: title, discipline, summary, primary academic anchor, exposition, cited sources. The text is hard-coded.

**Intent.** Stand somewhere and read the scholarship the engine rests on.

**Rebuild.** Reads the fields from the beacon `@miadi/foundations-wampum-narrative-engine` (`listFields`,
`getSourcesFor`, `governanceNotice`) instead of carrying its own copy. On the desk it is part of Backstage, cited by
address (`miadi-foundation:wampum-narrative-engine`), and the governance notice is shown with every field. An
episode's own foundations (for example Episode 57's `nicolas-renaud-wampum-practice`) appear only where the episode's
audience admits the reader, and never through the desk's doorway.

### OralJournal

**As built.** A recorder with states IDLE → RECORDING → TRANSCRIBING → REVIEW_TRANSCRIPTION (or ERROR). The audio is
sent whole to Gemini with an API key held in the app, then the person edits the title and text and saves an entry
with coordinates, a place name and a simulation flag to a local database. There is no playback.

**Intent.** Speak on the land, see your words, correct them, keep them where you were.

**Rebuild.** Not rebuilt in the desk. The phone-capture page already records a take into its episode, transcribes it
and keeps the text beside the audio, and the desk cites a take by address (`miadi-chronicle:<N>/captures/<take>`).
The prototype's review step, where the person corrects the transcription before it is kept, is the part to keep. In
the desk it is the author's revision of their own card.

### PlaceBinding (Land GPS)

**As built.** Four presets bind real places to belts: Ganondagan → Kaswentha, Onondaga Nation → Hiawatha, Great
Lakes → Dish with One Spoon, Albany → Covenant Chain. A simulated coordinate within 0.05° of a preset switches the
active belt. The compass is decorative. There is no real location.

**Intent.** Where you stand changes what you read.

**Rebuild.** In the desk, the place is the episode: a desk is opened on an episode, and its Backstage and its belts
are that episode's. Binding a belt to a physical site is **not carried** (see *Not carried forward*).

### SovereigntyAudit (sandbox)

**As built.** Four OCAP and four CARE checkboxes and an "external ML training" switch produce a percentage score and
a status tag. The text promises a quarantine that no code performs.

**Intent.** The ethics are written into the system, not added after.

**Rebuild.** Not as a score: a checked box is not compliance. The intent is carried by rules the desk already
enforces: the episode's audience gate, the doorway that admits only addresses an anonymous visitor can open, the
governance notice on every belt-meaning surface, and `Belt.custodianship.cannot_be_extracted`, which refuses a belt
rather than redacting it.

### DialogueLounge

**As built.** A chat with Gemini under a system instruction that voices Mia (structure) and Miette (story) and says
"Do not claim Elder or sacred authority". Four suggestion chips. AI and Communications toggles can block it.

**Intent.** Think aloud with two voices beside the belt.

**Rebuild.** Not as a free chat. At the desk, an agent brings a question or a spark with its sources, and the author
decides (`@miadi/authors-desk` suggestions). Mia and Miette post with their own identities. The instruction "do not
claim Elder or sacred authority" becomes the protocol layer (L4) of the reading composer
(`perspective-prompt-layering.spec.md`), where it is enforced by `mayGenerateInto()` and not by a prompt.

### SettingsToggles

**As built.** Switches for location simulation, the AI layer ("Disabling AI returns offline-only, pre-loaded text")
and Communications.

**Rebuild.** Carried as a principle: every component above works with no model call. Generation is a separate,
named act that the reader starts.

---

## Data

| prototype (Kotlin) | rebuilt over |
|---|---|
| `WampumBelt { id, name, category: String, description, width, height, notation: String, anchors, commitmentLog }` | engine `Belt { id, title, category?: 'treaty' \| 'peace' \| 'alliance' \| 'memory' \| 'unity', notation: { rows, columns, cells, authored_by?, authored_at? }, anchors, commitment?, custodianship? }`. The category is absent until a person chooses one |
| `NarrativeAnchor { id, title, row, col, readings: Map }` | engine `NarrativeAnchor { id, row, col, title, readings?, annotations? }` |
| `CommitmentLog { title, signatories: String, status: String, lastPolished: Long }` | engine `CommitmentLog { signatories: string[], witnesses?, status, note?, last_affirmed? }` |
| `PerspectiveItem { id, label, stance, register: String }` | engine `RelationalPerspective { id, display, stance, register, consent_required }` in a `PerspectiveRegistry` |
| `AcademicField { id, title, discipline, summary, primaryAnchor, content, sources }` | the beacon's `manifest/fields.json` and `foundations/*.md` |
| `JournalEntry { title, text, audioPath, timestamp, latitude, longitude, isAccepted, locationName, isSimulation }` | a phone-capture take (`captures/<take>/capture.json`, transcriptions beside it) |
| `LocationPreset { name, label, lat, lng, boundBeltId }` | none: the episode is the place |

## Creative Advancement Scenarios

**Creative Advancement Scenario**: The author reads the belt their scenes made

**User Intent**: See what the desk's three acts become on a belt, and what is still theirs to weave.
**Current Reality**: The author has staged three scenes. The desk has run the crossing and holds a belt with three
anchors on an unwoven field.
**Natural Progression Steps**:
  1. The Belt panel shows `BeltLoom` beside the crossing report, with the caption that the field is unwoven.
  2. The author selects an anchor, and `AnchorReadings` shows the registered positions, each with an empty column.
  3. The report's `authoring_required` notes each offer a path into an empty A Question card.
**Achieved Outcome**: The author sees their scenes as places on a belt, and sees which parts only they can give.
**Supporting Features**: `BeltLoom`, `AnchorReadings`, the desk's crossing and suggestions.

**Creative Advancement Scenario**: The author weaves their own belt

**User Intent**: Give the belt a pattern.
**Current Reality**: The author's belt is blank white shell.
**Natural Progression Steps**:
  1. `BeadLoomEditor` opens on the author's own belt with its rows and columns.
  2. The author sets beads to quahog purple, and each save is a revision with their name on the notation.
  3. The desk reruns the crossing with the authored notation, and the `notation` note leaves the report.
**Achieved Outcome**: A woven belt whose pattern is the author's, recorded as theirs.
**Supporting Features**: `BeadLoomEditor`, `setCell`, the desk's revision guard, `projectNarrative(…, { notation })`.

**Creative Advancement Scenario**: A bond is renewed by the people who hold it

**User Intent**: Keep a commitment alive.
**Current Reality**: A belt's commitment names its signatories, and it was last affirmed months ago.
**Natural Progression Steps**:
  1. `CommitmentView` shows the signatories and the time since the last affirmation.
  2. A signed-in signatory renews it. The log records who renewed it and when.
**Achieved Outcome**: The commitment reads as renewed, and the record says by whom.
**Supporting Features**: `CommitmentView`, `polishTheChain`, the person's sign-in.

## Not carried forward

| as built | why not |
|---|---|
| Four historical belts (Kaswentha, Hiawatha, Dish with One Spoon, Covenant Chain) with approximated notations | Their patterns are records held in custodianship (the Onondaga Nation are Keepers of the Central Fire). An approximation drawn by a generator is not theirs to ship. A web component shows only belts the episode holds. |
| Readings in the voices of an Elder / Keeper ("Sacred Register") and a Host Nation Envoy for those belts, and mock first-person Elder readings in the sandbox | They are machine-written text in a register of testimony. The engine refuses generation into the sacred register (`mayGenerateInto`), and its README asks a work with no standing to fill ELDER to register its own positions instead. |
| The ELDER and MIA readings written automatically on every pinned anchor | A pin creates a place, not a reading. |
| One-tap "Renew Alliance" on a historical treaty's bond, and the tarnish-scrubbing chain | A single user renewing a treaty's bond by tapping turns a teaching into a mechanic. The chronicle's rights-holder protocol forbids it (`miadi-chronicle/foundations/funding-and-monetization/rights-holder-protocol.md`). Renewal belongs to signatories. |
| Real treaty sites bound to belts by coordinates | Place anchoring must not encode community-specific or sacred-site knowledge without consent and custodianship review (`android-presentation-app.spec.md`, *Cultural-protocol caution*). |
| The sovereignty audit score | A checklist score is not compliance, and the prototype's promised quarantine does not exist. |
| A model API key inside the client app, and the whole recording sent from the device to a model | A key in a client is readable by anyone who has the app, and the journal's audio belongs in the episode's custody. |
| The green theme named "purple" and "gold" | The belt's own materials name the colours: white shell and quahog purple. |

## Cultural-protocol caution (kept from the June spec)

A component **presents** a belt. It never authors, corrects, or claims authority over a belt's meaning, and it
labels any machine reading as craft, not testimony. Notation, field shape and category are authored by people, and
none of them is derived or defaulted. The governance notice travels with every belt-meaning surface. An absent
custodianship record reads as absent, never as permission. Build the loom, and leave the weaving to the keepers.

## Relations (kin)

- **Came from:** the Android prototype at `16e0c73` and its AI Studio editing address above. Before it came the
  origin artifact `jgwill/pto-wampum-belt-sequencing-non-linear-storytelling2606` (2026-06-04), which had the same
  four preset belts, and `android-presentation-app.spec.md` (jgwill/Miadi `c2477c4b`), the spec written before the
  build.
- **Relies on:** `@miadi/wampum-narrative-engine` (types, `notationRows`, `anchorAt`, `setCell`, `blankNotation`,
  `isWoven`, `createRegistry`, `mayGenerateInto`, `polishTheChain`, `callUnderReview`), `@miadi/ncp-wampum-bridge`
  (`projectNarrative`, `beltLayout`), `@miadi/foundations-wampum-narrative-engine` (fields, sources, governance), and
  `@miadi/authors-desk` (suggestions, the revision guard). A change these components need lands in those packages
  first.
- **Relied on by:** Episode 560's Author's Desk (`app/ncp/desk`), jgwill/Miadi#780.
- **Walks beside:** `perspective-prompt-layering.spec.md` (the four-layer composer that would fill a reading),
  `two-eyed-perspective-engine.spec.md` (Mia and Miette as registered positions, exploratory),
  `ncp-wampum-schema-bridge.spec.md`.
- **Decisions held:**
  - Placement by moment in the bridge: William, jgwill/Miadi#438.
  - The weave and category of any belt made from Episode 120's threads: William.
  - Whether Mia and Miette become registered positions: `two-eyed-perspective-engine.spec.md`, still exploratory.
  - Anything drawn from Nicolas Renaud's work: Episode 120, thread PT8, until William decides how to offer it.
