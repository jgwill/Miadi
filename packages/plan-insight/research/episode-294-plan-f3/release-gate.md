# Release Gate — `@miadi/plan-insight` v-next

Refs: jgwill/Miadi#537.

## Required before publish
```bash
cd /a/ws/jgwill/Miadi-plan-insight-f3-relational-lifecycle/packages/plan-insight
npm test
npm run type-check
npm run build
npm pack --dry-run
```

## Publish boundary
Publish is not authorized by this source-packet PR. A human must explicitly release the gate after reviewing issue closure, PR diff, npm pack output, and Chronicle handoff.
