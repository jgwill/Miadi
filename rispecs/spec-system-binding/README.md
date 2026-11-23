# Spec and system binding

**Desired outcome:** a topic's specification and its stateloom system of drawings are one model, bound from both sides, so a person and an agent discuss the Factory's definitions on a drawing and the prose keeps the intent.

**Status:** proposed 2026-11-23. Nothing is built.

Read in this order:

1. [`spec-system-binding.spec.md`](./spec-system-binding.spec.md): what exists today in the loom, in the RISE text and in this repository, the intent, the binding, roles, citations, the check, the export, and the four decisions held for Guillaume.
2. [`spec-system-binding.erdf.json`](./spec-system-binding.erdf.json): the data of the binding, as an entity-relationship drawing (valid by `validate_erd`, 12 entities).
3. [`spec-system-binding.kin.md`](./spec-system-binding.kin.md): the three repositories that carry the change and what each asks.

Issues: jgwill/llms-txt#48 (the RISE text), jgwill/smcraft#35 (the loom), miadisabelle/mightyeagle#28 (the session that builds it).
