# Draft, not opened: an issue for jgwill/Miadi

The skill `structural-issue-authoring` asks that an issue be drafted and opened on a person's word. This draft waits for Guillaume. The work below it is committed under jgwill/Miadi#1067, the mail seat's issue, where its errors were made.

## Title

Every factory agent knows which host it runs on, and how gaia's factory and the fork's factory on eury relate

## Context

- On 2026-11-25 the factory mail seat on gaia answered Jerry about miadi.gmusicassembly.com (factory mail uids 211 and 213) without knowing that this site is the fork miadisabelle/mightyeagle running on eury, Jerry's machine. It called his token the platform's writer key, which was wrong, and it corrected itself in the next message.
- Measured that day:
  - Both factories reach the ilex wheel.
  - Each keeps its own token store. Eury's store began as a copy of gaia's: 151 against 163 credentials, the latest from 2026-11-08.
  - Eury's chronicle clone was 22 commits behind gaia's bare repository and held 13 uncommitted entries.
  - Eury's `.env`, copied from gaia's, still names gaia's hosts in three variables.
  - Eury's tide is in observer mode, and the refusal text names gaia on every host.
- No skill in `skills/` named eury, the fork, or the relation between the two factories.

## Desired State

An agent that starts in jgwill/Miadi on gaia, or in the fork on eury, finds `skills/miadi-hosts`. It knows which host it runs on, what each host holds, who holds what (Guillaume and Jerry), and how work moves between them: a PR up to jgwill/Miadi, a PR down to the fork assigned to Gerico1007, and a pull of the chronicle. When a fact moves, the skill is corrected the same day.

## Action Steps

- [x] `skills/miadi-hosts/SKILL.md`, linked from `.claude/skills` and `.agents/skills`, with a row in the AGENTS.md index
- [x] One line about eury in `skills/chronicle-medicine-wheel`, and one rule in `skills/miadi-factory-mail` (find the host before answering)
- [ ] The fork receives these files when it next receives upstream `main`, and the witness seat on eury reads the skill
- [ ] H1: the tide refusal names the host that answered (`app/api/tide/companion/route.ts`, `app/api/tide/agents/open/route.ts`)
- [ ] H2: eury's `.env` names its own hosts in `MIADI_CHRONICLE_URL_BASE`, `MIADI_WRITING_HOST` and `MIADI_EXPLORER_HOST`, or leaves them unset
- [ ] H3: a decision on token stores across hosts (synchronized, or each page says which host a token belongs to)
- [ ] H4: eury's chronicle clone is pulled, and its seats' files are pushed, on a schedule or by a named seat
- [ ] H5: gmusic's `.env` on eury keeps his person token under `MIADI_PERSON_TOKEN` only

## Structural Tension

Two factories now run, on two machines with two owners, and the agents of each knew only their own. Their answers to the people of the other factory were wrong in ways nobody could see from inside.

## Related

- jgwill/Miadi#1067, the mail seat; jgwill/Miadi#937, terminal identity; jgwill/Miadi#1093, episode comments, not yet on eury
- jgwill/Miadi#1094 and miadisabelle/mightyeagle#35 (the up loop), miadisabelle/mightyeagle#36 (the down loop, assigned to Gerico1007)
- jgwill/miadi-orchestration-kit#44 (the atelier-jerry plugin, open since 2026-11-16)
- The decomposition: `.pde/2611131449--95ec0a65-89bf-4b3e-a75a-efe55220433d/2611251333--d7112271-296b-4805-97a4-441e34ff7c05/`
