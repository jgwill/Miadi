# RISPEC: @miadi/capture-service

RISE = Reverse-engineer, Intent-extract, Specify, Export.

Purpose: server-side capture ingestion, normalization, and handoff surface.
Install: `pnpm add @miadi/capture-service` or workspace `pnpm -w add @miadi/capture-service@workspace:* --filter <consumer-package>`.
Contract: public exports, schemas, CLI flags, or adapter payloads owned by this package.
Authority: `package.json`, source exports, tests, and release metadata remain truth.
Handoff: verify exports, examples, test evidence, and publish/stub/deprecated status.
