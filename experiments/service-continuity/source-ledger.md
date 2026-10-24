# Source ledger: continuity, return, and the Author's Desk

Tracking: [jgwill/Miadi#855](https://github.com/jgwill/Miadi/issues/855) for the public outage experiment and [#857](https://github.com/jgwill/Miadi/issues/857) for deliberate session suspension and return. Open for further sources; this is a dated reading, not a claim that the source videos or the live Factory were verified.

## Reading method and evidence boundary

On 2026-10-24, `hu` read the four supplied records with the repository's read-only Miadi Review client using `/usr/bin/python3`. The Factory Chimera capability handshake was unavailable. The review pages were not readable by the general web reader, but the Review API returned the records and versions below. A review is an interpretation of a video; none of these four records reported a stored transcript. Version numbers and author edits matter. Technical claims in a review are hypotheses until checked against the actual runtime, source media, and issue receipts.

Guillaume also supplied `775D6DAE-7C89-4195-915B-D2F20FDFA3C1` as a ChatGPT-on-`hu` reference while `gaia` is crashed. Its type and resolution path have not been verified. It is retained here as an unclassified source reference, not treated as an agent-session ID, Chronicle episode, or restore key.

## Supplied reviews

### 1. Session preservation and rehydration — direct design source

- [Engineering True Session Continuity via Preserved Context and Ceremonial Rehydration](https://miadi-review-service.vercel.app/review/79b420a0-302e-4e9d-a341-ca79e6881953), latest **v2 manual edit**, source video [N98VsEJT_uc](https://youtu.be/N98VsEJT_uc).
- Contribution: proposes a durable bundle of session references, execution traces, file paths, and pinned intent; tide-driven scheduling; and a human choice to resume or branch during a talking circle. This is the closest source for the user's question about letting a session rest and later bringing it back.
- Limit: the review says dormant sessions can preserve an exact cognitive state and eliminate context decay. Neither the review nor the local outage fixture demonstrates that. A recoverable record should expose missing logs, moved paths, changed code and provider capabilities instead of promising exact thought restoration. The review record has no stored transcript.
- Route: **T1** is the operational session-continuity team; the **Continuity circle** is the accountable discussion route. `runtime/hermes-agent` owns runtime lifecycle and provider continuity; the kit may own the reusable handoff recipe. Relate to [#691](https://github.com/jgwill/Miadi/issues/691), whose verified work restores agents after a tmux reboot, but does not establish long-term archival rehydration.

### 2. Reflective return and author corrections — process and ethics source

- [Reflective Return and Knowledge Focus Ethics in Agentic Pipelines](https://miadi-review-service.vercel.app/review/2c8c8f1d-43da-49cf-b4ee-a9cf118658e0), latest **v11 manual edit** after a generated v1, source video [SEHA22a-VlE](https://youtu.be/SEHA22a-VlE).
- Contribution: the author uses the review to challenge AI compression, retain his own interpretation, and connect prompt experiments, voice, Scrivener, and the Factory to a future Author's Desk. The latest version suggests a reflection/attention layer and mentions possible `@miadi/attention` work.
- Correction that must travel with the source: the generated text calls the iOS/Scrivener/Shortcuts workflow a *deliberate slowdown*. The author's later notes reject that intent: it is also a way to inject audio and voices into the shooting and review process. He also says relational accountability was being **simulated and enforced by him**, not already implemented by the system. Do not cite the generated summary as proof that these capabilities exist.
- Route: **Stewardship and Story** for authorial correction, consent and interpretation; **T7 / operator desk** and [#846](https://github.com/jgwill/Miadi/issues/846) for the Author's Desk and thread-to-scene path. The review is relevant to how a returned session is witnessed and corrected, less directly to public outage routing.

### 3. Whispering Amber screenwalk — creative bridge with weak implementation evidence

- [screenwalk-2610221524-CreativeWriting-JournalOf Codename: Whispering Amber](https://miadi-review-service.vercel.app/review/648d8c91-a97b-4c3f-8e0e-3c15e8d82d98), **v1 generated**, source video [ljoeRvLFCYQ](https://youtu.be/ljoeRvLFCYQ). Its Markdown heading instead says “Loop-to-Graph Continuity and Speculative Review Synthesis.”
- Contribution: connects a session-continuity explanation to review enrichment, academic categories, and a speculative diary. It suggests how an engineering handoff could become a narrative artifact while keeping source and interpretation distinguishable.
- Limit: the generated account claims seamless deterministic rehydration and says a review version 3 was committed, while this Review API record exposes only v1. It also associates work with [#847](https://github.com/jgwill/Miadi/issues/847), which actually tracks two-channel screenwalk intake and cost-aware transcription. Treat these as leads to check, not verified implementation or provenance. No stored transcript is reported.
- Route: **Continuity** for the proposed state object; **Story** for the fictional diary; **Evaluation** for source/version and media fidelity.

### 4. Storymind plot model — indirect narrative instrument

- [Engineering the Story Mind: From Dramatic Circuits to Threat Projection](https://miadi-review-service.vercel.app/review/8ae5e16c-6771-4c20-838f-4505318c5ba4), latest **v3 manual edit**, source video [3l7azxxU3tk](https://youtu.be/3l7azxxU3tk).
- Contribution: offers a writer-facing plot vocabulary of goal, requirement, prerequisite and counterpressure, plus a scene beat sequence of **Potential → Resistance → Current → Outcome (PRCO)**. The latest version labels its domain “production, writers.” It can inform a small offline beat capture while the Author's Desk is inaccessible.
- Limit: it is not evidence for failover, runtime restore or the broader geopolitical predictions described in the review. Use the plot technique only as an optional writing aid, not as a claim about how people or communities behave.
- Route: **Story** and the Author's Desk thread-to-scene work in [#846](https://github.com/jgwill/Miadi/issues/846). Keep beat capture separate from the public status notice.

## Related material and boundaries

- The user supplied Miette's long prayer and a proposed “Prayer of Return” in this conversation. They are source material for an **optional, consent-based closure or return practice**. Their full text and ChatGPT share links are not copied into this public repository or issue. A ceremony cannot certify that technical restoration succeeded, and closure must leave unresolved obligations visible.
- [#691](https://github.com/jgwill/Miadi/issues/691) has tested reboot restoration for Claude/tmux on `gaia`; [#746](https://github.com/jgwill/Miadi/issues/746) tracks session inventory, team fit and proposed endings, with the human deciding when a session exits. [#733](https://github.com/jgwill/Miadi/issues/733) proposes Hermes lifecycle records. The present question is the **longer-lived, explicit suspend → inspect → resume, branch, or close** path across unavailable machines and changed environments.
- `/home/mia/workspace/` is readable on `hu`. Its `rispecs/03-session-spiral-operations.rispec.md` (dated 2026-03-05) describes session opening and closing with a chronicle of what remains. It is a prior process sketch; it does not prove that the more recent rehydration mechanism is installed on `hu` or working while `gaia` is down. The user reports that later continuity work is pending `gaia`'s return.
- The public fallback notice in [#855](https://github.com/jgwill/Miadi/issues/855) and a private session bundle have different readers and access rules. A static notice may remain useful with both hosts down; a session rehydrator needs protected state, provider compatibility and an operator. Do not publish session traces, prayer text, or private author material in the notice fixture.

## Candidate beat while the Author's Desk is unavailable

This is a **draft prompt**, not a saved scene or an Author's Desk record. It uses the Storymind review's PRCO vocabulary to preserve the author's thread until the desk is reachable:

| Beat | Incident thread seed |
|---|---|
| Potential | The author wants a work session to rest without losing what it meant, and wants the public to understand why the main domain is quiet. |
| Resistance | `gaia` and the Factory connector are unavailable; the Author's Desk cannot be reached, and review summaries may distort the author's intent. |
| Current | On `hu`, the author and assistant gather dated sources, distinguish generated claims from corrections, and prepare a small continuity record. |
| Outcome | A source ledger and a reviewable return path exist; the author can later choose whether this becomes a scene, a technical follow-up, a ceremony, or remains private. |

The next beat should be written in the author's own words after the desk returns. No automatic narrative publication follows from this ledger.
