# RISPEC: @miadi/workbench

RISE = Reverse-engineer, Intent-extract, Specify, Export.

Purpose: developer workbench for testing Miadi packages and flows.
Install: `pnpm add @miadi/workbench` or workspace `pnpm -w add @miadi/workbench@workspace:* --filter <consumer-package>`.
Contract: public exports, schemas, CLI flags, or adapter payloads owned by this package.
Authority: `package.json`, source exports, tests, and release metadata remain truth.
Handoff: verify exports, examples, test evidence, and publish/stub/deprecated status.
