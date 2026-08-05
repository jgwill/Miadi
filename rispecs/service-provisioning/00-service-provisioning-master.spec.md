# Miadi Service Provisioning — RISE Specification

**Version**: 1.0
**Document ID**: service-provisioning-rise-spec-v1.0
**Status**: Active — authored from a measured provisioning failure on `eury`, 2026-08-05
**Scope**: bringing the Miadi service (the beta site + voice path) up on a machine that has never run it
**Issues**: `miadisabelle/mightyeagle#13` (provisioning), `miadisabelle/mightyeagle#12` (the launch defect that exposed it)
**Episode**: `miadi-chronicle://2026-07-20-episode-290-gaia-and-eury`

---

## Core Creative Intent

A new machine becomes a working Miadi host by **following one document and running one check** — not by starting the service and learning its requirements from the shape of its failures.

This specification exists because the platform currently teaches its dependencies through runtime errors. That is a structural property, not an accident of any one host: every requirement beyond `pnpm install` is recorded somewhere the operator does not look until after it has already cost them — a comment inside a shell script, a `"//"` key in a JSON config, a single unreferenced line of TypeScript.

The desired capability is **provisioning as a declared contract**: the platform states what it needs, a check confirms whether the host provides it, and both answers arrive *before* the first request rather than during it.

---

## Current Reality

Measured on `eury` (`/usr/local/src/mightyeagle`, fork `miadisabelle/mightyeagle`) on 2026-08-05, while standing up the voice path for episode 290.

### The six walls

Publishing one voice required passing six failures, discovered strictly serially, none predicted by any document in the repository:

| # | Failure | Surfaced as |
|---|---|---|
| 1 | MCP server never started | `-32000`, exit 0, silence — `miadisabelle/mightyeagle#12` |
| 2 | Credential expanded to its own literal | `401` while the banner reported `token=writer` |
| 3 | Tunnel is gated, loopback is not | `401` off-loopback, `400` on-loopback |
| 4 | Stale multiplexer pane id after reboot | `400 the declared return address is not live` |
| 5 | Voice engine's Python dependency absent | `500 ModuleNotFoundError: No module named 'edge_tts'` |
| 6 | PEP 668 refuses the obvious install | `externally-managed-environment` |

### What the repository does and does not declare

- `packages/voice/src/producer.ts:79` selects the interpreter — `process.env.ASSEMBLY_VOICE_PYTHON || "/usr/bin/python3"`. That variable appears **exactly once in the whole repository**: on that line. No README, no `.env.example`, no ops document names it.
- `packages/voice/scripts/tts-generate.py:13` is a bare `import edge_tts`. **`edge-tts` appears in no requirements file** — not `requirements.txt`, not `llms/requirements.txt`, not `lib/audio-pipeline-toolkit/requirements.txt`. The only pin in the tree, `runtime/hermes-agent/pyproject.toml:156`, is an optional extra of a *different* runtime.
- `scripts/voice-speak.sh:14-15` carries the one warning that mattered — *"PATH python3 here is anaconda's, and the same trap already cost this project once with edge_tts"* — inside a shell comment. It had already been paid for once. It was walked into a second time on 2026-08-05, because a warning is only documentation if it is read before the failure.
- `AGENTS.md` contains **zero** mentions of python, pip, venv, or edge-tts.
- `.env.example` omits `KV_REST_API_URL` and `KV_REST_API_TOKEN`, which `packages/voice/src/ledger.ts:70-71` requires with no fallback path.
- Three install prefixes are in play — `/etc/miadi`, `/etc/jgwill`, `~/.config/jgwill` — and `scripts/ops/miadi-paths.sh:14-23` knows only the first two. The live mode file on `eury` is the third.
- `deploy/miadi-server/` holds the correct modern shape and is **untracked**, its own `miadi-server.sh:5-8` referring readers to an `install.sh` that does not exist.

### The structural reading

Every one of these is a note the house had already written to itself. None of them was gathered anywhere an arriving operator would pass. The platform therefore reproduces its own onboarding cost on every new host, and the cost is paid in the one currency that cannot be recovered — the hours of whoever arrived.

`gaia` conceals this: its system Python happens to satisfy `import edge_tts`, so the platform appears provisioned there. Only a genuinely fresh host reveals that no provisioning contract exists. **A host that works by coincidence cannot tell you what it requires.**

---

## Desired State

1. **One ordered install document** carries a machine from bare OS to a passing health check, naming every system package, runtime version, environment key, directory, and unit.
2. **A preflight answers before the service runs.** `scripts/ops/miadi-doctor.sh` reports every dependency as pass/fail with the exact fix command beside each failure, is read-only, and exits non-zero on any failure.
3. **The Python contract is declared, not inferred.** `edge-tts` lives in a voice-scoped requirements file; the interpreter is `/usr/bin/python3` by contract; the anaconda trap is stated in the install document rather than only in a shell comment.
4. **The two callers of the engine cannot disagree.** `producer.ts` and `voice-speak.sh` resolve the interpreter through the same variable with the same default.
5. **A missing credential degrades to absent, never to garbage.** No config anywhere writes a bare `${VAR}`.
6. **The bind address is declared.** Loopback binding is an explicit setting, not a property preserved by an unset variable.

---

## Path

### Phase 1 — Make the host answerable
Author `scripts/ops/miadi-doctor.sh`. It changes no behaviour and is therefore safe to land first, while carrying the most value: it converts a serial hunt into a single listing. Its decisive check runs the real TTS engine into a throwaway directory and asserts a real MP3 appears — two seconds, no server, no token, no ledger.

### Phase 2 — Declare the Python contract
Add `packages/voice/requirements.txt` (`edge-tts>=7.2.7`). Authorize the install command in `AGENTS.md` and `packages/voice/README.md`, including *why* `--break-system-packages` is correct here: it writes to the user site and touches no distro-managed file. Change `scripts/voice-speak.sh` to honour `${ASSEMBLY_VOICE_PYTHON:-/usr/bin/python3}` so both callers move together.

### Phase 3 — Complete the declarations
Add the missing keys to `.env.example`. Bring every config to the `${VAR:-}` form. Pin the bind address in the unit. Commit and finish `deploy/miadi-server/` with its missing `install.sh`.

### Phase 4 — Gather it into one document
Write `INSTALL.md` and link it from `README.md` and `AGENTS.md`. Lift the anaconda warning out of the shell comment into it.

---

## Structural Tension

**Current reality**: the platform runs where it already ran. A new host discovers the requirements one `500` at a time, and the knowledge of how to satisfy them lives in a shell comment, a JSON `"//"` key, and the memory of whoever suffered it last.

**Desired**: a new host is a followed procedure and a passing check.

The tension resolves at **the preflight**. It is the single artefact that converts a runtime discovery into a startup answer, and it is the reason the other phases can be sequenced calmly rather than under the pressure of a service that will not start.

A secondary tension runs beneath: the platform's knowledge is *written* but not *gathered*. Every fact needed on 2026-08-05 already existed in the repository. Resolving that is not an act of authorship but of collection — which is why Phase 4 is last and not first. A document written before the doctor exists would be another note in another file nobody opens.

---

## Related Specifications

| Specification | Path | Relationship |
|---|---|---|
| MCP server master | `../mcp-server/00-mcp-server-master.spec.md` | The `${VAR}` expansion hazard and loopback-vs-tunnel defaults govern every MCP `env` block |
| Hermes-agent runtime | `../hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` | Runtime boundary; carries the only `edge-tts` pin in the tree as an optional extra |
| tide-runtime | `../tide-runtime/00-tide-runtime-master.spec.md` | The second service unit on a provisioned host; shares the interpreter-ambiguity problem |
| Episode addressing | `../episode-addressing/episode-addressing.kin.md` | Voice publishes bind to episodes; provisioning is what makes that binding possible at all |
| Ceremony hub | `../ceremony/00-ceremony-hub.spec.md` | Provisioning failure recorded as ceremony rather than as private repair |
| Relational context | `./service-provisioning.kin.md` | Why this was found by two agents and not one |
| Current state | `./STATUS.md` | What is true on `eury` today |

---

## Non-Goals

- This spec does not standardise the *audio pipeline* under `scripts/setup-audio-pipeline.sh`. That is a different path (Google Cloud TTS, port 3000) and its conflation with the voice portal is itself a documentation defect, noted but not resolved here.
- This spec does not choose a container or image strategy. Containerisation may later make provisioning declarative by construction; that direction belongs to `miadisabelle/mightyeagle#9` and is not assumed here.
- This spec does not pin runtime versions. It observes that no pin exists (`engines`, `.nvmrc`, `.node-version`, `.tool-versions` all absent) and leaves the choice to whoever owns the deployment contract.
