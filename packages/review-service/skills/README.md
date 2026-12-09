# The review skills live in jgwill/dotagents

The three Miadi review skills, `miadi-review`, `miadi-review-academic-fields` and
`miadi-review-internal-usage`, live in **jgwill/dotagents** under `skills/`, checked out at
`~/.agents` (jgwill/dotagents#43, merged by jgwill/dotagents#44). Their whole content moved
there: `SKILL.md`, `scripts/`, `examples/`, `tests/` and `cache/`.

In each checkout of this repository, the three folders here are symbolic links to the
dotagents checkout of that host. Git ignores the three link paths (root `.gitignore`), so no
host's path is committed. Make them once per checkout:

```bash
packages/review-service/skills/link-to-dotagents.sh        # MIADI_DOTAGENTS_ROOT, default $HOME/.agents
```

The factory's own paths keep working through the links: `scripts/review-local.sh`,
`DOWNLOAD_ALL.sh`, and `node packages/review-service/skills/miadi-review/scripts/transcribe-video.mjs`,
which finds `packages/review-service/app` through the link it was run by (or
`MIADI_REVIEW_SERVICE_ROOT`).

- This repository: jgwill/Miadi#1117, PR jgwill/Miadi#1118
- Receiving side: jgwill/dotagents#43, PR jgwill/dotagents#44
- Episode 590 (miadi-chronicle://590) made the links, 2026-12-06
