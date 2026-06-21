# Episode Registration

What this enables: Miadi **registers a new miadi-chronicle episode** (or **enters an existing one**) — scaffolding the folder by the understood pattern, recording the related paths + related issues, and declaring the episode's relationships to every repo it involves. This is the logic that, today, a human + agent perform by hand (episode 075 is the worked example); the desired state is Miadi performing it.

> RISE specification. Companion to `plan-to-episode-pipeline.spec.md` (Stage 4). Provenance: episode 075, hub issue jgwill/Miadi#445.

## Desired Outcome Definition

From a plan-presentation event and its Miette perspective, Miadi produces a registered episode: a canonical folder under `/srv/miadi/episodes/miadi-chronicle/` with seed instruction files, a durable ledger of related paths and issues, and a hub issue in jgwill/Miadi that cross-links the involved repos. The creator knows it is reached when the episode folder, its `source-ledger.md`, its AGENTS.md "Related Issues" section, and the cross-repo links all exist and resolve, with no manual stitching.

## Current Reality

- Episode folders are created by hand. The naming pattern is understood but not encoded: `<date YYYY-MM-DD>-episode-<NNN>-<slug>/`.
- Relationships to other repos are discovered by searching each repo's issues by hand at registration time.
- The episodes repo (`/srv/miadi/episodes`) pushes to gaia `voice-episodes.git`, not GitHub; the GitHub relationships live as issues + comments in the involved repos.

## Structural Tension

- **Current reality:** registration is a manual, per-episode ritual rediscovered each time.
- **Desired outcome:** registration is a repeatable capability Miadi runs, encoding the pattern once.
- **Natural progression:** the naming pattern, the ledger shape, and the cross-repo declaration below are the encodable pieces — once named here, Miadi advances from hand-authoring toward owning the act.

## Operations

### Register a new episode
- **Behavior:**
  1. Determine the next episode number from the chronicle index and a slug from the plan's intent.
  2. Scaffold `/srv/miadi/episodes/miadi-chronicle/<date>-episode-<NNN>-<slug>/` with `AGENTS.md` (intent + Related Issues), `CLAUDE.md` (`use @./AGENTS.md`), `PATHS.md` (involved paths).
  3. Write `source-ledger.md` recording related paths + related issues.
  4. Open the episode-hub issue in jgwill/Miadi (title = the episode folder path, matching the convention of jgwill/Miadi#423, jgwill/Miadi#424) and post cross-link comments on the most-relevant existing issue in each involved repo.
  5. Commit the episode folder to the gaia remote, referencing the hub issue.

### Enter an existing episode
- **Behavior:** Resolve the episode by number/slug, read its `AGENTS.md` + `PATHS.md` + `source-ledger.md`, refresh the Related Issues section and the hub issue with any newly-involved repos, and continue the pipeline from the stage the episode has reached.

## Cross-Repo Relationship Declaration

For each involved path, resolve its git remote to a repo, search that repo for the most-relevant existing issue (link, do not duplicate), and record the relationship. Episode 075's declaration:

| Repo (path) | Role | Existing issues (link, don't duplicate) |
|---|---|---|
| jgwill/src (`/a/src/miette/`) | Origin — event interpretation + tracing | jgwill/src#190, jgwill/src#477, jgwill/src#289, jgwill/src#217 |
| jgwill/Miadi (`/src/Miadi`) | Platform / `@miadi/` + episode-hub registry | jgwill/Miadi#445 (hub), jgwill/Miadi#102, jgwill/Miadi#354, jgwill/Miadi#390, jgwill/Miadi#392, jgwill/Miadi#406, jgwill/Miadi#439 |
| miadisabelle/home (`/home/mia/.claude/plans`) | The center where plans live; plan aggregation | miadisabelle/home#31 |
| jgwill/miadi-passages (`/home/mia/Documents/Twine`) | Twinery → HTML + MP3 distribution | jgwill/miadi-passages#3 |
| jgwill/medicine-wheel | SOUTH practice / ceremony / relational accountability | — (no host issue yet; recorded here + in ledger) |
| miadisabelle/Etuaptmumk-RSM (`/a/src/IAIP/prototypes/artefacts`) | IAIP / Two-Eyed Seeing / deep-search reuse | miadisabelle/Etuaptmumk-RSM#17, miadisabelle/Etuaptmumk-RSM#6 |

- **Registration rule:** when an involved repo has a relevant existing issue, cross-link it (comment back to the hub). When it has none, record the relationship in the hub issue + the episode `source-ledger.md` rather than forcing a comment on an unrelated issue.
- **Reference rule:** always use full `owner/repo#number` references so cross-repo links resolve correctly.

## Creative Advancement Scenario: Registering episode 075

**User Intent**: Give episode 075 adequate relationships to the repos it involves.
**Current Reality**: A staged episode folder with seed files and no declared relationships.
**Natural Progression Steps**:
  1. Resolve each involved path to its repo; search for relevant existing issues.
  2. Open hub issue jgwill/Miadi#445 with the relationship map + registration protocol.
  3. Cross-link comments on jgwill/src#477, miadisabelle/home#31, jgwill/miadi-passages#3, miadisabelle/Etuaptmumk-RSM#17.
  4. Record the same in the episode's `source-ledger.md` + AGENTS.md "Related Issues".
  5. Commit + push the episode folder to gaia, referencing jgwill/Miadi#445.
**Achieved Outcome**: Episode 075 is registered, its family of repos named, its hub discoverable.

## Black-Box Test

Another LLM can register a new episode from this spec alone: it knows the folder pattern, the seed files, the ledger shape, the hub-issue title convention, the link-don't-duplicate rule, and the full-reference rule.
