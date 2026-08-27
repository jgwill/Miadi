# @miadi/attention-ui

Reusable React presentation for Chronicle ATTENTION. The package owns the
review/answer interaction, accessible semantic markup, stable `attention-*`
class names, and host-overridable labels/theme. It owns no transport.

```tsx
import { AttentionPanel } from "@miadi/attention-ui"

<AttentionPanel
  items={items}
  onAnswer={async (item, answer) => {
    await client.answer({ episode: item.episode, id: item.id, answer })
    return { tone: "ok", message: "Answer recorded." }
  }}
/>
```

The host supplies items and `onAnswer`; therefore a Next route, MCP-backed
desktop UI, Forgewright view, or another agent-authored interface can reuse the
same component without inheriting Miadi URLs, tokens, filesystem roots, or
medicine-wheel configuration.

Contract and first host: [jgwill/Miadi#631](https://github.com/jgwill/Miadi/issues/631).
