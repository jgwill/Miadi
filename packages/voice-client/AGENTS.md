# package `@miadi/voice-client`

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes and other repos live here. Convention:
jgwill/Miadi#685.

- The token-tier naming is the portal's own law (`lib/api-tokens.ts`): the portal once had
  eight names for two ideas, and an MCP server holding a reader-tier value under a
  writer-sounding name had every write answer 401 with nothing in the name to explain why.
- The server has refused a publish without an answerable `origin` since 2026-08-04.
- The ranked episode resolver is owed by the voice-episode-binding spec
  (`packages/voice-mcp/SPEC-LINKS.md` § *What the missing document blocks*, now in
  `packages/voice-mcp/AGENTS.md`).
- `rispecs/`: the package's RISE pair; not shipped.

## Moved from the README

Verified 2026-08-04: of 100 records in the live ledger, 7 could name their
episode, and only incidentally, because an agent happened to be standing in the
folder. 
**From the Next app** — the source module directly:

```ts
import { EPISODE_METADATA_KEY, type VoicePublishRequest }
  from "@/packages/voice-client/src/envelope";
```

The two differ because this package publishes a built `dist` (so Node can import
it at runtime) and therefore writes explicit `.js` specifiers in its own imports,
while the app's webpack pass does not alias `.js` to `.ts`
(`experimental.extensionAlias` is unset in `next.config.ts`). `envelope.ts` is
deliberately free of relative imports so it can be read from either side.


### Development

pnpm workspace. Never run `npm install` here.

```bash
pnpm --filter @miadi/voice-client build       # tsc → dist/
pnpm --filter @miadi/voice-client test        # 10 contract tests, no network
```

Tests inject `fetch`; nothing here reaches the network. They cover the two things
a voice caller gets wrong: the credential tier, and whether a record can say
which episode it belongs to.

