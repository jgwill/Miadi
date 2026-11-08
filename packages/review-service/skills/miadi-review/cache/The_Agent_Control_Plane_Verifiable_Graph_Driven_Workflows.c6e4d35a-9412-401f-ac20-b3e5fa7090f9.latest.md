# The Agent Control Plane: Verifiable Graph-Driven Workflows

> Source: **Agentic engineering: Graphs, workflows, verifiable coding agent runtimes, and staying in control** — Mixture of Experts with Alex & Norin Lavaee
> https://youtu.be/epg292lGCZ4

## Summary

Alex Lavace and Ray Fernando examine the architectural shift from unstructured coding loops to verifiable, graph-driven agent runtimes. By applying control theory to agent execution, systems can enforce deterministic verification gates, structured artifact handoffs, and dual-level checkpointing. This runtime model eliminates transcript ambiguity, manages finite context windows through verbatim compaction, and supports durable multi-hour autonomous execution with human-in-the-loop steering.


## Questions

* How this could help the graph implementation on `jgwill/medicine-wheel` (`@medicine-wheel/app`)? How could it help workflow management implementation to coordinate adequatly? 

## Aspects

### Control Theory Framing for Agent Loops (03:04-06:44)

Software engineering is framed as a closed-loop control system where test suites, linters, and type-checkers act as sensors. Instead of one-shot prompting, a controller continuously evaluates errors against acceptance setpoints until explicit green-light stop conditions are satisfied. [03:04-06:44]

### Graph Coordination vs Linear Transcripts (06:44-11:12)

While linear transcripts merely log history, directed acyclic graphs coordinate complex workflows. DAGs define task dependencies, enable parallel execution branches, bound concurrency to prevent rate limits, and provide an inspectable topology of system state. [06:44-11:12]

### Four-Stage Built-in Verification Pipeline (14:17-18:41)

Verification decouples correctness from model self-reporting through a four-stage pipeline: propose candidate changes, measure executable evidence via deterministic tools, perform independent review in isolated context, and decide pass/repair actions. [14:17-18:41]

### Context Engineering and Verbatim Compaction (21:05-28:05)

Rather than passing full conversation histories or lossy summaries, stages communicate via file artifacts and declared deltas. Verbatim compaction selectively prunes obsolete passed tests while preserving failed traces, retaining high-resolution debugging signal within finite token windows. [21:05-28:05]

### Durability and Dual-Level Checkpointing (28:08-32:00)

Long-running agent workflows survive interrupts and crashes through dual-level checkpoints tracking graph nodes and model context traces. Engineers can pause, steer, or resume execution mid-flight without corrupting existing git trees or restarting runs from scratch. [28:08-32:00]

## End-results and Core Aspect

### Core Aspect — Atomic Verifiable Agent Runtime (01:05-02:30)

Atomic provides an open-source, graph-based runtime transforming non-deterministic LLM coding outputs into auditable, durable, and verifiable engineering workflows with CI-level trust and human-in-the-loop steering. [01:05-02:30]

### Results

- **Significant Engineering Time Savings (36:00-36:43):** Engineering teams using structured workflows like Atomic save upwards of 1.5 hours per task by automating research, plan generation, and regression verification across large pull requests. [36:00-36:43]
- **Deterministic Brownfield Codebase Modernization (10:15-10:55):** Large migrations and 100+ commit PRs are automatically partitioned into parallel audits—covering security, deployments, and database migrations—detecting regressions without manual intervention. [10:15-10:55]
- **Reliable Multi-Hour Autonomous Execution (28:15-31:45):** Systems execute across multi-hour sessions with zero loss of progress, automatically resuming from exact node failures and auto-injecting continuation hooks during mid-run human steering. [28:15-31:45]
- **Drift-Free Implementation via Create-Spec (37:10-38:43):** The create-spec skill and rigid schema boundaries prevent agent over-scoping, producing precise diffs aligned with team architectural standards instead of massive, unreviewable pull requests. [37:10-38:43]

---

## Online Review

[The Agent Control Plane: Verifiable Graph-Driven Workflows](https://miadi-review-service.vercel.app/review/c6e4d35a-9412-401f-ac20-b3e5fa7090f9)
