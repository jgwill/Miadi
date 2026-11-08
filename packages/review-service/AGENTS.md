Miadi Review skill: `skills/miadi-review/SKILL.md` from this package root. On Ilex, Pi discovers the same live source through `~/.pi/agent/skills/miadi-review`; keep that entry as a symlink rather than copying the skill.

## Where this code comes from, and who deploys it

`app/` is a v0 project. Guillaume develops it in v0, v0 deploys it on Vercel, and he brings
the code here from a zip with `_UNZIP_and_PREP_COMMITS.sh` (`* jgwill/Miadi#666`). So:

- Agents never deploy the review service: no `vercel` command, no Vercel MCP deploy, no
  CLI borrowed from another user.
- Agents never report or investigate its deploy state, Vercel checks, or
  `TEAM_ACCESS_REQUIRED`. The project stays on Vercel's free plan; that is settled.
- An edit to `app/` made here is overwritten by the next zip. A change the service needs is
  written as a v0 prompt in `prompts/<yymmdd>-<topic>.md` for Guillaume to give v0, and
  shown to him in the output.
- `prompts/`, `skills/`, `scripts/` and this file live outside `app/` and survive the zip.
