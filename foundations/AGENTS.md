# AGENTS.md - foundations

* Skill: `../skills/deep-research-foundations` should state well what we want to construct in this folder

* After committing a new or changed packet, publish it from the repo root:
  `node packages/foundations/scripts/release.mjs`. It publishes `@miadi/foundations`
  only when packets changed since the published version, commits the version bump
  with a pathspec, and leaves the push to you. `--dry-run` says what it would do.
  Once npm trusts `.github/workflows/foundations-publish.yml`, a push to main does
  the same, and the two never publish the same content twice. (jgwill/Miadi#547)
