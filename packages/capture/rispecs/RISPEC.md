# RISPEC: @miadi/capture

RISE = Reverse-engineer, Intent-extract, Specify, Export.

Purpose: public capture subsystem entrypoint.
Install: `pnpm add @miadi/capture` or workspace `pnpm -w add @miadi/capture@workspace:* --filter <consumer-package>`.
Contract: public exports, schemas, CLI flags, or adapter payloads owned by this package.
Authority: `package.json`, source exports, tests, and release metadata remain truth.
Handoff: verify exports, examples, test evidence, and publish/stub/deprecated status.
