# RISPEC: @miadi/stcbots

RISE = Reverse-engineer, Intent-extract, Specify, Export.

Purpose: bot integration surfaces for STC-style orchestration.
Install: `pnpm add @miadi/stcbots` or workspace `pnpm -w add @miadi/stcbots@workspace:* --filter <consumer-package>`.
Contract: public exports, schemas, CLI flags, or adapter payloads owned by this package.
Authority: `package.json`, source exports, tests, and release metadata remain truth.
Handoff: verify exports, examples, test evidence, and publish/stub/deprecated status.
