# RISPEC: @miadi/hooks-gateway

RISE = Reverse-engineer, Intent-extract, Specify, Export.

Purpose: gateway surface that receives, validates, and routes hook events.
Install: `pnpm add @miadi/hooks-gateway` or workspace `pnpm -w add @miadi/hooks-gateway@workspace:* --filter <consumer-package>`.
Contract: public exports, schemas, CLI flags, or adapter payloads owned by this package.
Authority: `package.json`, source exports, tests, and release metadata remain truth.
Handoff: verify exports, examples, test evidence, and publish/stub/deprecated status.
