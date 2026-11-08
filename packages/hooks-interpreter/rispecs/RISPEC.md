# RISPEC: @miadi/hooks-interpreter

RISE = Reverse-engineer, Intent-extract, Specify, Export.

Purpose: interpreter that turns hook envelopes into agent-readable meaning and next actions.
Install: `pnpm add @miadi/hooks-interpreter` or workspace `pnpm -w add @miadi/hooks-interpreter@workspace:* --filter <consumer-package>`.
Contract: public exports, schemas, CLI flags, or adapter payloads owned by this package.
Authority: `package.json`, source exports, tests, and release metadata remain truth.
Handoff: verify exports, examples, test evidence, and publish/stub/deprecated status.
