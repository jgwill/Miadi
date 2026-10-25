// The lineage this package ships: rows recorded from William's word, read
// after a host's own file (`--lineage`, `MIADI_REPOSITORY_LINEAGE`). Kept as a module, not a file beside dist/, so it
// travels with the code into a bundle. One JSON row per line, as in a hub.
//
// Source: Episode 297, screenwalk 2610221013 at 10:03-11:21, and the feedback
// map's V5 and V6. Three lineages applying one principle, none depending on
// another. Every row is pending until William reads it.

export const SHIPPED_LINEAGE_SOURCE = "@miadi/relational-git-repository-mapper (shipped)";

export const SHIPPED_LINEAGE_JSONL = `{"from":"repository:jgwill/coaiajs","to":"repository:avadisabelle/coaia-narrative","type":"learned-from","description":"coaiajs holds what the coaia-narrative prototype explored, the narrative context protocol applied to structural tension charts, plus more, and works on its own. Neither depends on the other.","statedBy":"William, screenwalk 2610221013, transcribed by mw-rwl-repo (claude-opus-5-5)","statedAt":"2026-10-22T10:13:00-04:00","grounding":["miadi-chronicle://297 captures/screenwalk-2610221013-DD-VideoExplainerFeedback-001/transcription-gemini.txt 10:03-10:20, 10:49-11:10","miadi-chronicle://297 captures/screenwalk-2610221013-DD-VideoExplainerFeedback-001/feedback-map.md V5"],"revision":"pending"}
{"from":"repository:jgwill/medicine-wheel","to":"repository:avadisabelle/coaia-narrative","type":"learned-from","description":"The medicine wheel learns from coaia-narrative's exploration of the narrative context protocol on structural tension charts, to implement the same thing with a different way of knowing. It does not depend on coaia-narrative.","statedBy":"William, screenwalk 2610221013, transcribed by mw-rwl-repo (claude-opus-5-5)","statedAt":"2026-10-22T10:13:00-04:00","grounding":["miadi-chronicle://297 captures/screenwalk-2610221013-DD-VideoExplainerFeedback-001/transcription-gemini.txt 10:49-11:21","miadi-chronicle://297 captures/screenwalk-2610221013-DD-VideoExplainerFeedback-001/feedback-map.md V5"],"revision":"pending"}
{"from":"repository:jgwill/medicine-wheel","to":"repository:jgwill/coaiajs","type":"learned-from","description":"The medicine wheel learns from coaiajs, which holds coaia-narrative's work and more, to implement the same thing with a different way of knowing. It does not depend on coaiajs.","statedBy":"William, screenwalk 2610221013, transcribed by mw-rwl-repo (claude-opus-5-5)","statedAt":"2026-10-22T10:13:00-04:00","grounding":["miadi-chronicle://297 captures/screenwalk-2610221013-DD-VideoExplainerFeedback-001/transcription-gemini.txt 11:03-11:21","miadi-chronicle://297 captures/screenwalk-2610221013-DD-VideoExplainerFeedback-001/feedback-map.md V5"],"revision":"pending"}
`;
