# Shared Spark Hunting

**Desired outcome:** two people who make things side by side find what lights up for both of them, with the help of their agents, and make one thing from it, in a circle where both sit.

**Status:** proposed 2026-11-23. Nothing is built and nobody has played. "Shared Spark Hunting" is a working name: Shared Spark is Jerry's name for his house.

Read in this order:

1. [`shared-spark-hunting.spec.md`](./shared-spark-hunting.spec.md): where the name comes from, what has already passed between the two houses, the intent, who may do what, the ten rules, a round, a spark, and the five decisions held.
2. [`shared-spark-hunting.sys.md`](./shared-spark-hunting.sys.md): the four drawings as pictures.
3. [`shared-spark-hunting.sysdf.json`](./shared-spark-hunting.sysdf.json): the system that binds them. `check_system`: 0 errors, 0 warnings, and the scenario replays to the end.
   - [`shared-spark-hunting.erdf.json`](./shared-spark-hunting.erdf.json), role data: 12 entities.
   - [`spark-lifecycle.smdf.json`](./spark-lifecycle.smdf.json), role spark: from noticed to made, declined, resting or dropped.
   - [`round-lifecycle.smdf.json`](./round-lifecycle.smdf.json), role round: from opened to returned or rested.
   - [`a-voice-for-the-clip.sqdf.json`](./a-voice-for-the-clip.sqdf.json), role a-voice-for-the-clip: one round as it could be played.
4. [`shared-spark-hunting.kin.md`](./shared-spark-hunting.kin.md): the relatives, and what each asks.

Issue: miadisabelle/mightyeagle#33.
