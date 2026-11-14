# 01 — Current reality (measured 2026-11-14)

## Skills in repositories

- A repository states its capabilities in `.miadi/capabilities.jsonl`: a header row `{"schema":"medicine-wheel/repository-capabilities","version":1,"repository":"<owner>/<repo>"}`, then one row per capability with `kind` (`package`, `cli`, `skill`), `name`, `address`, `statement`, `status`, `statedBy`, `statedAt`, `grounding` (the files it was read from) and `revision`.
- jgwill/Miadi's file holds 112 rows: 63 packages, 26 CLIs, 22 skills. A skill row reads, for example, `{"kind":"skill","name":"chronicle-medicine-wheel","address":"miadi-capability://jgwill/Miadi/skill/chronicle-medicine-wheel","grounding":["skills/chronicle-medicine-wheel/SKILL.md"],...}`. Last written 2026-11-11 (5883c645). jgwill/medicine-wheel has its own.
- The file is written by `npx @medicine-wheel/developer-repository-mapping capabilities scan --write` (0.27.13 on npm). The scan reads the default branch from git objects, never the working tree, and finds every `SKILL.md` outside `node_modules` and archives. `miadi-repomap capabilities` lists who provides what across repositories.
- A capability is cited as `miadi-capability:<owner>/<repo>/<kind>/<name>` (`@miadi/episodic-memory-schema`, `episode-capability.ts`), and an episode holds capabilities on its Capabilities card.

## Skills in LangFuse

- The Ceremony project holds three skills: `video-explainer` (v1, no production label, 2026-11-11), `ceremony-with-guillaume` (v1, no production label, 2026-11-10) and `episode-video-describe` (v1 and v2, v2 production, 2026-11-14). None of the three has a repository.
- A skill version is a set of files (`SKILL.md` and supporting files). Each file comes back with its `path`, `sha256Hash` and, on request, its `content`. Versions cannot be edited. Labels move between versions. LangFuse reads the skill's name and description from `SKILL.md`'s frontmatter.
- `POST /api/public/skills` makes a version from files. `PATCH /api/public/skills/<name>/versions/<n>` sets its labels. `langfuse skills install <name>` installs a skill on a host and keeps `langfuse-skills.lock`.
- The prompt `episode-video-describe` names its skill in its config: `{"skill": {"name", "version", "label", "provider"}}` (`@miadi/llmops` 0.5.1, `--skill-version`).

## What does not exist

- No skill in LangFuse names the repository and commit it came from.
- No capability row names a provider or a provider version.
- Nothing compares the two, and nothing moves a change from one to the other.
