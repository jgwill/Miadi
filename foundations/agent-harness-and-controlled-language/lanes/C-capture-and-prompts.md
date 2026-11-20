# Lane C: capture on the prompt path, and prompts as versioned artefacts

Research lane C for the foundations packet, 2026-11-20. Research only. Every source below was opened on 2026-11-20.
`verified: yes` means the opened page showed author or publisher, title and year. Living documentation pages
(OpenTelemetry specification, Claude Code docs, Langfuse docs) showed publisher and title but no year, so they are
`verified: no` with `opened: yes`, and their content was still read and quoted from the page.

Code read for this lane: `claude/miadi-session-observability/hooks/hooks.json`,
`hooks/claude_hooks/corrective_feedback_hook.sh`, `accepted_redirection_hook.sh`, `user_prompt_submit_hook.sh`
in jgwill/miadi-orchestration-kit, and `/a/src/Miadi/packages/llmops/src/episode-video.ts` and `labels.ts`.
Host Claude Code version: 2.1.329.

## Findings

### C-F1

Claude Code runs matching hooks in parallel. A UserPromptSubmit command hook defaults to a 30 s timeout, not 600 s. At timeout it is cancelled, its output discarded, and the prompt proceeds with a transcript notice. Sources: C-S7.
For the factory: the three hooks without `timeout` held each prompt up to 30 s, then lost their work.

### C-F2

`"async": true` runs a command hook in the background: it cannot block, its timeout is not enforced, and its `additionalContext` reaches the model next turn. Under `claude -p` a running one is killed as `cancelled`. Sources: C-S7.
For the factory: corrective-feedback and redirection capture print nothing, so they can go async or detached; the neighbours notice stays synchronous.

### C-F3

Dapper writes spans to local log files, coalesced and asynchronous to the traced application; a daemon collects them later at the lowest scheduler priority "in case CPU contention arises". A root span costs 204 ns. Sources: C-S1.
For the factory: the hook should append the raw prompt event once; transcript parsing belongs in a detached, niced pass.

### C-F4

Dapper samples, and records "the actual sampling probability used" with each trace, so analysis accounts for what was not kept. Sources: C-S1.
For the factory: the `tail -50` and `tail -30` windows are an unrecorded sample; a rejection more than 50 lines back at the next prompt is never read, and nothing records that.

### C-F5

Dean and Barroso name background daemons, shared resources and queueing as causes of tail latency. With fan-out, rare slow parts dominate: 1-in-100 slow servers make 63% of 100-way requests slow. They advise preferring requests "for which a user is waiting" and throttling background work. Sources: C-S5.
For the factory: a prompt waits for its slowest parallel hook.

### C-F6

OpenTelemetry calls a span processor's `OnEnd` synchronously, so it "should not block". The batch processor queues finished spans (default 2048), exports every 5000 ms, drops spans when the queue is full, and export "MUST NOT block indefinitely". Sources: C-S2.
For the factory: each hook splits into a bounded enqueue on the prompt path and an exporter off it.

### C-F7

OpenTelemetry requires counts of attributes, events and links dropped by limits to be available to exporters; spans dropped from a full queue carry `error.type=queue_full`; an OTLP client "SHOULD maintain a counter of such dropped data". Sources: C-S2, C-S3, C-S4.
For the factory: a skipped or cancelled capture should leave a countable line naming what was not kept.

### C-F8

A cancelled hook cannot write its own record. Claude Code logs each hook's end and duration, including `timed out after <N>ms` and `cancelled`, only in the debug log (v2.1.296 or later). Sources: C-S7.
For the factory: write a start marker on entry and an end marker on exit; a sweep counts starts without ends.

### C-F9

Saltzer and Schroeder's fail-safe default denies when a check fails. Claude Code keeps it for SDK callbacks on UserPromptSubmit, offers `onFailure: "block"`, and warns against trusting a stalled PreToolUse hook as a gate. Sources: C-S6, C-S7.
For the factory: capture should fail open; the secret, clone and tmux guards (`timeout: 10`, no `onFailure`) fail open too.

### C-F10

Tafreshipour et al. studied 1,262 prompt changes in 243 repositories: 21.9% were documented in commit messages, and changes could introduce logical inconsistencies or misalign with model output. Liang et al. (20 interviews) find prompt programmers struggle to form reliable mental models. Sources: C-S8, C-S9.
For the factory: each agent-written prompt version needs a stated reason and a check.

### C-F11

Langfuse serves the `production` label by default, rolls back by moving it, and answers 404 for a missing label, never falling back silently; SDKs serve cached prompts while revalidating. MLflow versions are immutable, with commit messages and movable aliases. Sources: C-S10 to C-S12.
For the factory: `saveEpisodeVideoTemplate` creates and labels `production` in one call, checked only by `episodeVideoTemplateProblem`.

### C-F12

APE keeps the model-proposed instruction scoring best on a target model. DSPy compiles pipelines against a metric. Meta-prompting has one model instruct and verify expert copies. promptfoo turns scores into assertions that fail CI when prompts change. Sources: C-S13 to C-S17.
For the factory: an agent-made prompt carries assertions, run before its label moves.

## Sources

```yaml
sources:
  - id: C-S1
    authors: Benjamin H. Sigelman, Luiz André Barroso, Mike Burrows, Pat Stephenson, Manoj Plakal, Donald Beaver, Saul Jaspan, Chandan Shanbhag
    year: 2010
    title: "Dapper, a Large-Scale Distributed Systems Tracing Infrastructure"
    venue: Google Technical Report dapper-2010-1, April 2010
    url: https://research.google/pubs/dapper-a-large-scale-distributed-systems-tracing-infrastructure/
    pdf: https://research.google.com/archive/papers/dapper-2010-1.pdf
    verified: yes
    note: "Read in the PDF: out-of-band collection (sec. 2.6), trace generation overhead 204 ns root span, 176 ns non-root, 9 ns unsampled annotation, 40 ns sampled; Table 2 sampling 1/1 to 1/1024 (latency +16.3% at 1/1, -0.20% at 1/1024, errors 2.5% and 0.15%); daemon under 0.3% of one core at lowest scheduler priority; adaptive sampling records the probability used."
    used_by: [C-F3, C-F4]

  - id: C-S2
    authors: OpenTelemetry Authors
    year: null
    title: "Tracing SDK (OpenTelemetry Specification)"
    venue: opentelemetry.io specification, status Stable with Development sections
    url: https://opentelemetry.io/docs/specs/otel/trace/sdk/
    opened: yes
    verified: no
    note: "No year on the page. Batching processor defaults maxQueueSize 2048, scheduledDelayMillis 5000, exportTimeoutMillis 30000, maxExportBatchSize 512; spans dropped when queue full; OnStart/OnEnd synchronous and should not block; Export MUST NOT block indefinitely; dropped counts MUST be available to exporters."
    used_by: [C-F6, C-F7]

  - id: C-S3
    authors: OpenTelemetry Authors
    year: null
    title: "Semantic conventions for OpenTelemetry SDK metrics"
    venue: OpenTelemetry Semantic Conventions, status Development
    url: https://opentelemetry.io/docs/specs/semconv/otel/sdk-metrics/
    opened: yes
    verified: no
    note: "No year on the page. otel.sdk.processor.span.processed with error.type queue_full for spans dropped from a full queue; queue.size and queue.capacity; otel.sdk.exporter.span.exported."
    used_by: [C-F7]

  - id: C-S4
    authors: OpenTelemetry Authors
    year: null
    title: "OTLP Specification 1.11.1"
    venue: opentelemetry.io specification, Stable for traces, metrics, logs
    url: https://opentelemetry.io/docs/specs/otlp/
    opened: yes
    verified: no
    note: "No year on the page. partial_success with rejected_spans count; non-retryable errors: the client MUST drop the data and SHOULD maintain a counter of such dropped data; exponential backoff on retry."
    used_by: [C-F7]

  - id: C-S5
    authors: Jeffrey Dean, Luiz André Barroso
    year: 2013
    title: "The Tail at Scale"
    venue: Communications of the ACM 56(2), February 2013, pp. 74-80
    doi: 10.1145/2408776.2408794
    url: https://research.google/pubs/pub40801/
    pdf: https://www.barroso.org/publications/TheTailAtScale.pdf
    verified: yes
    note: "DOI and issue read from the PDF. cacm.acm.org returned 403. Causes: shared resources, daemons, maintenance activities, queueing. Remedies: differentiating service classes, reducing head-of-line blocking, managing background activities and synchronized disruption."
    used_by: [C-F5]

  - id: C-S6
    authors: Jerome H. Saltzer, Michael D. Schroeder
    year: 1975
    title: "The Protection of Information in Computer Systems"
    venue: Proceedings of the IEEE 63(9), September 1975, starting p. 1278
    url: https://web.mit.edu/Saltzer/www/publications/protection/
    pdf: https://courses.cs.washington.edu/courses/cse550/20au/papers/CSE550.saltzer1975.pdf
    verified: yes
    note: "Year, volume and issue read from the scanned PDF header; title and authors from the MIT page. Fail-safe defaults: base access decisions on permission rather than exclusion. DOI not seen on an opened page, left out."
    used_by: [C-F9]

  - id: C-S7
    authors: Anthropic
    year: null
    title: "Hooks reference (Claude Code documentation)"
    venue: code.claude.com documentation
    url: https://code.claude.com/docs/en/hooks
    opened: yes
    verified: no
    note: "No year on the page. Quoted: timeout defaults 600 for command, lowered to 30 on UserPromptSubmit; SessionEnd 1.5 s shared budget; matching hooks run in parallel; timed-out UserPromptSubmit hook is canceled, output discarded, prompt still reaches Claude, transcript shows a notice; onFailure block; async true not timeout-enforced, output next turn, killed as cancelled at -p teardown; asyncRewake timeout enforced; debug log Hooks lines with duration, timed out after <N>ms, cancelled (v2.1.296+)."
    used_by: [C-F1, C-F2, C-F8, C-F9]

  - id: C-S8
    authors: Mahan Tafreshipour, Aaron Imani, Eric Huang, Eduardo Almeida, Thomas Zimmermann, Iftekhar Ahmed
    year: 2025
    title: "Prompting in the Wild: An Empirical Study of Prompt Evolution in Software Repositories"
    venue: MSR 2025 (arXiv:2412.17298, "Accepted at MSR 2025")
    doi: 10.48550/arXiv.2412.17298
    url: https://arxiv.org/abs/2412.17298
    verified: yes
    used_by: [C-F10]

  - id: C-S9
    authors: Jenny T. Liang, Melissa Lin, Nikitha Rao, Brad A. Myers
    year: 2025
    title: "Prompts Are Programs Too! Understanding How Developers Build Software Containing Prompts"
    venue: FSE 2025 (arXiv:2409.12447 v2, "Accepted to FSE'25"; v1 September 2024)
    doi: 10.48550/arXiv.2409.12447
    url: https://arxiv.org/abs/2409.12447
    verified: yes
    used_by: [C-F10]

  - id: C-S10
    authors: Langfuse
    year: null
    title: "Prompt Version Control (Langfuse documentation)"
    venue: langfuse.com documentation
    url: https://langfuse.com/docs/prompt-management/features/prompt-version-control
    opened: yes
    verified: no
    note: "No year on the page. Version id per version; latest label; production served by default; 404 on missing label, no silent fallback; rollback by moving production; protected labels for admins and owners on paid plans."
    used_by: [C-F11]

  - id: C-S11
    authors: Langfuse
    year: null
    title: "Caching of Prompts in Client SDKs (Langfuse documentation)"
    venue: langfuse.com documentation
    url: https://langfuse.com/docs/prompt-management/features/caching
    opened: yes
    verified: no
    note: "No year on the page. Default TTL 60 s; stale served while revalidating in the background; optional fallback prompt."
    used_by: [C-F11]

  - id: C-S12
    authors: MLflow Project (LF Projects, LLC)
    year: 2025
    title: "Prompt Registry (MLflow documentation)"
    venue: mlflow.org documentation, /docs/latest/
    url: https://mlflow.org/docs/latest/genai/prompt-registry/
    verified: yes
    note: "Year from the page footer copyright (2025). Immutable versions, commit messages, aliases such as production, load by prompts:/name/version or @alias."
    used_by: [C-F11]

  - id: C-S13
    authors: Omar Khattab, Arnav Singhvi, Paridhi Maheshwari, Zhiyuan Zhang, Keshav Santhanam, Sri Vardhamanan A, Saiful Haq, Ashutosh Sharma, Thomas Joshi, Hanna Moazam, Heather Miller, Matei Zaharia, Christopher Potts
    year: 2024
    title: "DSPy: Compiling Declarative Language Model Calls into State-of-the-Art Pipelines"
    venue: ICLR 2024 (arXiv:2310.03714, October 2023, titled "... into Self-Improving Pipelines")
    url: https://proceedings.iclr.cc/paper_files/paper/2024/hash/f1cf02ce09757f57c3b93c0db83181e0-Abstract-Conference.html
    verified: yes
    used_by: [C-F12]

  - id: C-S14
    authors: Yongchao Zhou, Andrei Ioan Muresanu, Ziwen Han, Keiran Paster, Silviu Pitis, Harris Chan, Jimmy Ba
    year: 2023
    title: "Large Language Models Are Human-Level Prompt Engineers"
    venue: ICLR 2023 (arXiv:2211.01910)
    url: https://iclr.cc/virtual/2023/poster/10850
    verified: yes
    note: "The ICLR page abstract says 21 of 24 tasks; the arXiv v2 abstract says 19 of 24."
    used_by: [C-F12]

  - id: C-S15
    authors: Mirac Suzgun, Adam Tauman Kalai
    year: 2024
    title: "Meta-Prompting: Enhancing Language Models with Task-Agnostic Scaffolding"
    venue: arXiv:2401.12954 (preprint, January 2024)
    url: https://arxiv.org/abs/2401.12954
    verified: yes
    used_by: [C-F12]

  - id: C-S16
    authors: Promptfoo, Inc.
    year: 2026
    title: "Assertions and Metrics - LLM Output Validation"
    venue: promptfoo.dev documentation (last updated Nov 20, 2026)
    url: https://www.promptfoo.dev/docs/configuration/expected-outputs/
    verified: yes
    used_by: [C-F12]

  - id: C-S17
    authors: Promptfoo, Inc.
    year: 2026
    title: "CI/CD Integration for LLM Eval and Security"
    venue: promptfoo.dev documentation (last updated Nov 20, 2026)
    url: https://www.promptfoo.dev/docs/integrations/ci-cd/
    verified: yes
    note: "Example workflow triggers on paths prompts/** and promptfooconfig.yaml; --fail-on-error; quality gate exits 1."
    used_by: [C-F12]
```

## Not found

- The Claude Code docs do not say whether a cancelled command hook's child processes (for example a `jq` started inside the `while` loop) are killed with it, or what exact notice text the transcript shows.
- No academic source found on fail-open versus fail-closed for telemetry specifically. C-S6 is about access control and is used for the principle only.
- No DOI seen on an opened page for C-S6 or C-S1. Wikipedia lists 10.1109/PROC.1975.9939 for C-S6, not checked at IEEE, left out of the YAML.
- No dated version of the OpenTelemetry, Claude Code or Langfuse pages. A dated citation would need a GitHub release or commit of each specification.
- The full text of C-S8 was not read beyond the arXiv abstract page, so no per-category counts of prompt change types are given.
- No study found that measures prompts written by agents for other agents inside a software repository, as the factory's scripts do. C-S13 to C-S15 study prompts optimised against a metric, not versions kept and reused in a registry.
