# package `miadi` (the umbrella)

## Relations — issues, repos, episodes, grounding

`js/README.md` is published to npm with the package. Pointers live here. Convention:
jgwill/Miadi#685.

- The README is the public form of the package map artifact
  (https://claude.ai/artifact/2AjhJ8nkqrSU5nDN1hK73u), written 2026-09-25. Before it, the
  package had no README.
- Its ranges track what is published, not what is local (`packages/AGENTS.md`, "Ranges rot
  silently"); run `node scripts/ops/verify-published-deps.mjs` after a publish round.
- `js/_install_logs.txt`, `py/`, `rispecs/`, `llms.txt`, `all`, `D1:`, `D3:`: not in the tarball
  (`files` is empty, so only `package.json` and the README ship).
