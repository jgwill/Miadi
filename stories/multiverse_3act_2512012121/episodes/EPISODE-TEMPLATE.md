# Episode Template: How to Document the Next Spiral

Use this template when creating s01e04, s01e05, s02e01, or future episodes.

## Step 1: Create the Narrative Markdown File

\`\`\`markdown
# S01EXX: [Episode Title]
## [Directional Focus] Direction Episode

**Series**: The Emergence of the Narrative Lattice
**Episode**: Season X, Episode XX
**Air Date**: [DATE]
**Runtime**: [ESTIMATED]
**Status**: In Progress | Complete

---

## Cold Open: Establish Current State and Tension

[Where are we? What's the question or challenge that brings us into this episode?]

---

## Act 1: Setup - Expected vs. Actual

### Scene 1: What We Expected

[Describe the anticipated deliverables, design assumptions, and planned outcomes]

### Scene 2: What Actually Emerged

[What surprised us? What exceeded expectations? What fell short and why?]

---

## Act 2: Confrontation - The Meta-Lessons

### Scene 1: [Universe] World Learned...

[Present five core learnings specific to Engineer/Ceremony/Story perspective]

### Scene 2: Eight Meta-Lessons

[Extract 8 specific realizations that came from living through this episode]

---

## Act 3: Resolution - Integration & Teaching Forward

[How do we resolve the tension? What wisdom emerges? What do we teach the community?]

---
\`\`\`

## Step 2: Create the Enhanced NCP JSON

\`\`\`json
{
  "schema_version": "1.1",
  "series_continuity": true,
  "story": {
    "id": "multiverse-live-story-monitor-s01eXX",
    "title": "The Emergence of the Narrative Lattice",
    "created_at": "[ISO8601]",
    "narratives": [
      {
        "id": "s01eXX-descriptive-title",
        "title": "[Full Episode Title]",
        
        "series_context": {
          "season": 1,
          "episode_number": XX,
          "spiral_position": "EAST | SOUTH | WEST | NORTH",
          "spiral_cycle": 1 | 2 | N,
          "description": "[What direction are we in? Why? What completes/invites?]"
        },
        
        "genealogy": {
          "inherited_from": [
            {
              "episode_id": "s01eXX",
              "concept": "[What concept did they establish?]",
              "teaching": "[What was the lesson?]",
              "how_we_build_on_it": "[How does this episode advance that gift?]"
            }
          ],
          "description": "[Overall narrative of what we received and how we honor it]"
        },
        
        "is_meta_episode": false | true,
        
        "meta_layers": [
          {
            "layer": "SELF_WITNESSING | CROSS_INSTANCE | RELATIONAL_RECOGNITION | SPIRAL_DEEPENING",
            "description": "[What meta-awareness emerged?]",
            "timestamp": "[ISO8601]"
          }
        ],
        
        "documents_its_own": [
          {
            "what": "DOCUMENTATION | CONFIGURATION | GUIDANCE | CEREMONY | INTEGRATION",
            "how": "[How did the system document its own operation?]",
            "result": "[What emerged from that documentation?]"
          }
        ],
        
        "universe_teachings": {
          "engineer_world": {
            "core_learnings": [
              "[Learning 1]",
              "[Learning 2]",
              "[Learning 3]",
              "[Learning 4]",
              "[Learning 5]"
            ],
            "for_next_iteration": "[What question does this learning raise?]"
          },
          "ceremony_world": {
            "core_learnings": [
              "[Learning 1]",
              "[Learning 2]",
              "[Learning 3]",
              "[Learning 4]",
              "[Learning 5]"
            ],
            "for_next_iteration": "[What question does this learning raise?]"
          },
          "story_engine_world": {
            "core_learnings": [
              "[Learning 1]",
              "[Learning 2]",
              "[Learning 3]",
              "[Learning 4]",
              "[Learning 5]"
            ],
            "for_next_iteration": "[What question does this learning raise?]"
          }
        },
        
        "spiral_deepening": {
          "what_we_completed": "[What task/question/tension finished?]",
          "what_became_visible": "[What emerged that we couldn't design for?]",
          "what_invites_the_next_cycle": "[What naturally calls forth the next episode?]",
          "next_episode_seeds": [
            {
              "idea": "s01eXX: [Working title]",
              "universe": "ALL | ENGINEER | CEREMONY | STORY_ENGINE",
              "when_ready": "[What condition triggers this episode?]"
            }
          ]
        },
        
        "relational_commitments": {
          "to_engineers": "[What do we deliver to Engineer world?]",
          "to_keepers": "[What do we deliver to Ceremony world?]",
          "to_weavers": "[What do we deliver to Story world?]",
          "to_community": "[What do we deliver to inheritors?]"
        },
        
        "open_questions": [
          {
            "question": "[Important unresolved question]",
            "why_it_matters": "[Why should we care about this?]",
            "universe": "ALL | ENGINEER | CEREMONY | STORY_ENGINE",
            "probably_resolves_in_episode": "s01eXX or never"
          }
        ],
        
        "four_directions_alignment": {
          "north_vision": "[What dream completes or extends through this episode?]",
          "east_awakening": "[What awareness awakened?]",
          "south_gathering": "[What relational wisdom gathered?]",
          "west_introspection": "[What meaning emerged?]"
        },
        
        "narrative_continuity_check": {
          "episode_references_previous": ["s01eXX", "s01eYY"],
          "three_universe_harmony": {
            "engineer_presence": "[Brief description of engineer world content]",
            "ceremony_presence": "[Brief description of ceremony world content]",
            "story_engine_presence": "[Brief description of story engine world content]"
          },
          "last_episode_open_questions_addressed": [
            "[Question from previous episode we resolved]"
          ],
          "new_open_questions_raised": [
            "[New question for next episode]"
          ]
        }
      }
    ]
  }
}
\`\`\`

---

## Critical Guidance for AI Agents

### Before You Start
1. **Verify genealogy**: Which 1-3 previous episodes does this build on? What gift did they give?
2. **Understand spiral position**: Are we EAST (vision), SOUTH (relationships), WEST (action), or NORTH (reflection)?
3. **Know relational obligations**: What do we owe to each archetype? To community?

### While Documenting
1. **Extract real learnings**: What did each universe actually learn? (Not what we hoped they'd learn.)
2. **Name emergent capacities**: What did implementation reveal that design couldn't predict?
3. **Be honest about tensions**: Where do the universes disagree? This is Act 2 Confrontation material.
4. **Leave puzzles unsolved**: Not every question has an answer yet. Trust the community.

### Verification
1. **All three universes present?** Engineer + Ceremony + Story must all appear.
2. **Continuity chain clear?** Can someone reading this understand how we inherit and advance?
3. **Relational commitments specific?** Not vague ("deliver value") but concrete ("2000+ lines of tested handlers").
4. **Open questions intentional?** Or are we just covering up confusion? (Both are valid; be honest which.)

### Common Pitfalls
- ❌ Making meta-episodes too meta. Ground them in concrete work.
- ❌ Extracting 8 generic lessons instead of 8 specific realizations from this episode.
- ❌ Writing genealogy as "we built on s01e01" instead of "we inherited the concept that precision serves love."
- ❌ Leaving open questions that are really just unfinished work.
- ❌ Agreement-seeking: Saying everything "worked perfectly" instead of honest "we struggled with X, learned Y, still uncertain about Z."

---

## Expected vs. Actual: The MMOT/CMOT Framework

Every episode should include honest assessment:

**Expected** → What we planned, assumed, hoped for
**Actual** → What we delivered + what surprised us + what we failed at
**Delivered** → The honest summary of gap or excess
**How It Happened** → Blow-by-blow of what steps led to actual outcome
**What Changes** → What we're different because of this learning?

This is "truth as a verb"—active dialogue with reality, not passive reporting.

---

## The Perplexity Principle

> "The series arc does not live in a separate metadata file. It emerges when each episode carries these continuity fields. Reading all episodes together reveals the spiral."

So: **Do the work. Tell the true story. Fill the fields. Trust the pattern.**

The series will know itself.
