# NARRATIVE PRACTICES

---
IMPORTANT
---

* OUTDATED, what is in `./stories/multiverse_3act_2512012121` might be more suitable, though all bellow is not all irrelevant, just not the source of truth.`./stories/multiverse_3act_2512012121/` contains episodes and schema that might be analyze to upgrade this file here.


---

# Storyline Extraction and Narrative Practice

## Turning Development into Story: The Miadi-18 Practice

To transform technical progress into rich narrative material for storytellers, we use the following reproducible workflow:

### 1. Extract Development History
- Use `git log --since="<period>" --oneline --no-merges` to gather all commit messages for a given timeframe (e.g., last 30 days).
- For deeper context, use `git log --stat` to see which files and features were touched.

### 2. Semantic Grouping
- Group commits by theme, feature, or type of work (e.g., testing, deployment, agent systems, documentation).
- Identify recurring challenges, breakthroughs, and patterns (e.g., dependency conflicts, test suite creation, agent orchestration).

### 3. Narrative Structuring
- Use a narrative framework such as the Three Act Structure:
  - **Act I (Setup):** The initial state, discovery of problems, and call to action.
  - **Act II (Confrontation):** The main challenges, conflicts, and iterative progress.
  - **Act III (Resolution):** The final integration, deployment, and reflection.
- Assign archetypes or roles to contributors and features (e.g., The Parity Seeker, The Toolsmith, The Orchestrator).
- Treat tools, scripts, and documents as "artifacts" or "magic items" in the story.

### 4. Outline Creation
- Draft a multi-episode or multi-chapter outline, with each episode focusing on a major arc, challenge, or breakthrough.
- Use editorial notes (see `DevelopmentalEditor.md`) to critique and iterate on the narrative for clarity, pacing, and thematic depth.

### 5. Documentation and Reuse
- Save the resulting outline in `STORYLINE.md`.
- Update `CLAUDE.md` with this practice so future contributors can repeat the process for new development cycles.
- Encourage storytellers to use ledgers, changelogs, and commit messages as "primary sources" for narrative construction.

### 6. Example
See `STORYLINE.md` for a full example of a season outline based on the last 30 days of development.

---

**This practice ensures that every technical iteration becomes a seed for new stories, making the Miadi-18 project a living narrative as well as a software platform.**

# Storyline and Ledger Reproduction Process

## How to Turn Development History into Narrative Storylines and Ledgers

This process ensures that any contributor can reproduce the practice of transforming technical work into narrative material, using the Miadi-18 repository as a living story engine.

### 1. Extract the Full Development History
- Use `git log --since="<period>" --stat --no-merges` to gather all commit messages and file changes for the desired timeframe (e.g., last 30 days).
- Save the output as `gitlog.txt` for reference and semantic grouping.

### 2. Prepare Narrative Reference Materials
- Open `stories/ThreeActStructure.md` for the narrative backbone and prompts.
- Open `stories/DevelopmentalEditor.md` for professional critique criteria (plot, pacing, character, theme).

### 3. Use SCRATCHPAD_STORY.md as a Story Lab
- Use `SCRATCHPAD_STORY.md` as a working area to:
  - Group and annotate commits by theme, arc, or character.
  - Draft multiple variations of the storyline (at least 3 for major cycles).
  - Experiment with different narrative structures, hooks, and resolutions.
  - Paste in relevant commit excerpts, summaries, or in-world artifacts.

### 4. Build Storyline Variations
- For each variation:
  - Map the story to the Three Act Structure (setup, confrontation, resolution).
  - Assign roles/archetypes to technical actors (Parity Seeker, Toolsmith, etc.).
  - Use real events, breakthroughs, and setbacks from the git log as plot points.
  - Make each variation distinct in focus, tone, or narrative device (e.g., one as a hero's journey, one as a team saga, one as a mystery/unveiling).

### 5. Critique and Iterate
- For each storyline draft, apply the criteria from `DevelopmentalEditor.md`:
  - Plot Structure: Is there a clear arc and resolution?
  - Pacing: Is the rhythm engaging, with no dragging or rushed sections?
  - Character: Are motivations and growth clear?
  - Theme: Is the central message reinforced?
- Write the critique and actionable notes in the SCRATCHPAD or directly in the storyline draft.

### 6. Finalize and Ledger
- Select the best storyline (or keep all as options for the team/storyteller).
- Move the final version(s) to `STORYLINE.md`.
- Write a professional ledger in `book/_/ledgers/ledger_storyline_critique_<date>.md` documenting:
  - The intention and process
  - The critique and actionable notes
  - The evolution and next steps

### 7. Document the Practice
- Update this section in `CLAUDE.md` if the process evolves.
- Reference the SCRATCHPAD, STORYLINE, and ledger files for future contributors.

---

**This workflow ensures that every technical cycle can be turned into multiple narrative options, critiqued, and documented for both technical and storytelling teams.**
