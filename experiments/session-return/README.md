# Synthetic session-return inspection

This is a read-only fixture for [Miadi #857](https://github.com/jgwill/Miadi/issues/857).
It tests whether a protected session record can tell an operator what survived
and what changed before a **human** chooses to resume, branch, defer, or close.
Every file and identifier here is synthetic. The tool neither captures nor
restarts a live session.

## Try both states

From this directory:

```sh
node inspect.mjs fixture/manifest.json fixture/current-clean.json fixture/baseline
node inspect.mjs fixture/manifest.json fixture/current-drift.json fixture/drift
node tests/inspect.test.mjs
```

The clean fixture has matching evidence bytes, checkout revision, and a claimed
available provider, and a claimed absent process. It becomes a **candidate for human review**, never an
automatic resume. The drift fixture deliberately has a moved conversation
file, missing trace, altered handoff, changed checkout revision, and unavailable
provider. Direct resume is blocked. The current-environment JSON is a supplied
claim; this script does not probe a live host to establish it.

The manifest keeps source identity, status dimensions, team and circle fit,
authorial intent and correction, access class, environment pointers, evidence
digests, a proposed disposition, and a limited verification receipt. Evidence
paths must remain within the chosen evidence root, including after symlink
resolution. The inspector hashes files without modifying them.

`fixture/decision-template.json` names the fields for a later human choice.
Its null fields are intentional: this experiment does not fabricate a decision
or an approval. Any real implementation needs a protected store, access
controls, a trusted current-environment probe, provider-specific resume
capability checks, and an append-only decision trail. Matching file hashes alone
cannot restore an agent's internal context.

This experiment is separate from the public outage notice in
[Miadi #855](https://github.com/jgwill/Miadi/issues/855). Never copy a real
transcript, token, or private path into that notice or this public fixture.
