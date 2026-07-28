# @miadi/hook-hermes-plugin

Opt-in Hermes Agent lifecycle adapter into `@miadi/hooks-core`. The existing `runtime/hermes-plugins/miadi` owns platform tools; this package owns the hook edge and performs no outbound publication.

The installer consumes exact alpha versions 0.5.4 of `@medicine-wheel/creative-problem-solving` and `@medicine-wheel/brainstorming`: it reads the desired result before installation and opens the convergent session as data.

```bash
npm install -g @miadi/hook-hermes-plugin
miadi-hermes-hook-plugin orient --outcome "Hermes lifecycle events arrive as consentful canonical records"
miadi-hermes-hook-plugin install --dry-run
miadi-hermes-hook-plugin install
hermes plugins enable miadi-hooks-core
```

Install copies the Python plugin to `$HERMES_HOME/plugins/miadi-hooks-core` but never enables it. It records the eight Hermes events currently mapped by hooks-core and preserves a git veto from `pre_tool_call`. Missing capture dependencies fail open. Obvious secret-bearing keys are redacted, and post-tool result bodies are not persisted.

V0 does not fix hooks-core's `/src` fallback, provide policy-complete pre-sink sanitization, or promote canonical envelopes to the primary file ledger. Those remain next-major work under jgwill/Miadi#392 and #568, carried by Chronicle Episode 300.
