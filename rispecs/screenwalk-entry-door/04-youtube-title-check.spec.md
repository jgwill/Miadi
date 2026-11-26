# 04 — The YouTube title check, and the creative title

## Behaviour

- The title (`proposal.title`) is what a viewer reads on YouTube, `screenwalk-<stamp> | Human Title` (`screenwalk-names` skill). The check refuses a title longer than 100 characters, and says where a longer one goes: "A YouTube title is 100 characters at most; this one has N. A longer creative title goes in creative_title, kept as written."
- The creative title (`proposal.creative_title`) is the walk's title as its author wrote it, at any length (2000 characters kept), when it is not the YouTube title. It is never refused for its length. Longer than 100 characters, the check says so as information: "The creative title has N characters, more than a YouTube title's 100. It is kept as written in creative_title; YouTube reads the title (M characters)." The page shows it under the check's answer with an information glyph; the API returns it in `notes`.
- The safe title is the file-safe name. Its form is checked as before; it has no length rule here.
- The creative title travels with the names of a round (`NamesProposal`) and is read back in the brief ("Creative title: …") and on the record page's Names card. It is not one of the three names a person decides on.
- One rule for every route that proposes names: the entry door (create and amend), `propose`, `revise`, and a decision's changes, because they all call `proposalProblems`. Existing records keep their names.

## Scenario: walk 2611260729-002

- Given a proposal whose title has 112 characters, the check refuses `proposal` with the sentence above, and nothing is written.
- Given the same 112 characters in `creative_title` and a title of 100 characters or fewer, the check passes and carries one note.

## How this was settled

The session brief of 2026-11-26 asked for the 100-character check on the safe title, read as the field that becomes the YouTube title. The factory's feedback the same day (Mia for the Miadi Factory, relayed by Iggy) showed that in the factory the title is the YouTube title, in the schema and in the naming skill, so the check stays on the title. What 2611260729-002 lacked was a place for a creative title that is not the YouTube title: `creative_title`.
