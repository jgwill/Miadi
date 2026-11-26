# Spec and system binding

**Desired outcome:** a topic's specification and its stateloom system of drawings are one model, bound from both sides, so a person and an agent discuss the Factory's definitions on a drawing and the prose keeps the intent.

**Status:** proposed 2026-11-23, nothing built in the loom. Drawn 2026-11-26: the system checks with 0 errors and 0 warnings and its scenario replays to its end.

Read in this order:

1. [`spec-system-binding.spec.md`](./spec-system-binding.spec.md): what exists today in the loom, in the RISE text and in this repository, the intent, the binding, roles, citations, the check, the export, and the four decisions held for Guillaume.
2. [`spec-system-binding.sysdf.json`](./spec-system-binding.sysdf.json): the system, and its rendering [`spec-system-binding.sys.md`](./spec-system-binding.sys.md). Its members:
   - [`spec-system-binding.erdf.json`](./spec-system-binding.erdf.json) (data): the binding, the episode, the wheel, the review and the policy (valid by `validate_erd`, 19 entities)
   - [`lifecycle.smdf.json`](./lifecycle.smdf.json) (lifecycle): a topic's model from prose alone to drawn, reviewed, agreed, implemented and returned
   - [`an-agent-takes-up-a-topic.sqdf.json`](./an-agent-takes-up-a-topic.sqdf.json) (scenario): what an agent session reads before it changes anything, and when it may
3. [`spec-system-binding.kin.md`](./spec-system-binding.kin.md): the three repositories that carry the change and what each asks.

Issues: jgwill/llms-txt#48 (the RISE text), jgwill/smcraft#35 (the loom), miadisabelle/mightyeagle#28 (the session that builds it).
