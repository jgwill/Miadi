# Miadi Service Provisioning — RISE Specification

**Version**: 1.1
**Document ID**: service-provisioning-rise-spec-v1.1
**Status**: Active — authored from a measured provisioning failure on `eury`, 2026-08-05; revised the same day against a second reader's verification of 47 claims
**Scope**: bringing the Miadi service (the beta site + voice path) up on a machine that has never run it
**Issues**: `miadisabelle/mightyeagle#13` (provisioning), `miadisabelle/mightyeagle#12` (the launch defect that exposed it)
**Episode**: `miadi-chronicle://2026-07-20-episode-290-gaia-and-eury`
**Ceremony**: `ceremony:1785949826444:6gz3g`

---

## Core Creative Intent

A new machine becomes a working Miadi host by **following one document and running one check** — not by starting the service and learning its requirements from the shape of its failures.

This specification exists because the platform currently teaches its dependencies through runtime errors. That is a structural property, not an accident of any one host: every requirement beyond `pnpm install` is recorded somewhere the operator does not look until after it has already cost them — a comment inside a shell script, a `"//"` key in a JSON config, a single unreferenced line of TypeScript.

The desired capability is **provisioning as a declared contract**: the platform states what it needs, a check confirms whether the host provides it, and both answers arrive *before* the first request rather than during it.

---

## Desired State

1. **One ordered install document** carries a machine from bare OS to a passing health check, naming every system package, runtime version, environment key, directory, and unit.
2. **A preflight answers before the service runs.** `scripts/ops/miadi-doctor.sh` reports every dependency as pass/fail with the exact fix command beside each failure, is read-only, and exits non-zero on any failure.
3. **The Python contract is declared, not inferred.** `edge-tts` lives in a voice-scoped requirements file; the interpreter is `/usr/bin/python3` by contract; the anaconda trap is stated in the install document rather than only in a shell comment.
4. **The two callers of the engine cannot disagree.** `producer.ts` and `voice-speak.sh` resolve the interpreter through the same variable with the same default.
5. **A missing credential degrades to absent, never to garbage.** No config anywhere writes a bare `${VAR}`.
6. **The bind address is declared.** Loopback binding is an explicit setting, not a property preserved by an unset variable.
7. **What the six walls resolved to is traceable.** Walls 1 and 3 were closed outside this spec — the entrypoint guard in `miadisabelle/mightyeagle#12` (commit `7e67ecb2`), and the loopback-by-default client config at `etc/mcp-config-voice-eury.json:16`. Wall 4 — a return address that names a multiplexer pane which no longer exists after a reboot — is closed by nothing here, and belongs to whoever owns the pane-identity contract, not to provisioning.
8. **Every provisioning step is reversible without downtime.** The order is build, then stop — a failed build costs nothing, per `scripts/ops/miadi-refresh.sh`. Any change that alters what the running service reads (`.env`, the unit, the mode file, the interpreter) states its reversal beside it, and the doctor is the test that the reversal landed. `STATUS.md` names the one change already reverted this way — `ASSEMBLY_VOICE_PYTHON=/opt/anaconda3/bin/python3` — as the model.
9. **The install document says where each credential comes from, never what it is.** `.env` is untracked and stays untracked. For every key the platform requires, the document names its issuer and its tier — `MIADI_API_TOKEN_WRITER` is the publishing tier and a reader token answers 401 on every publish; `KV_REST_API_URL`/`KV_REST_API_TOKEN` come from the Upstash instance; the Blob/R2 set is required by the producer (`packages/voice/README.md:34-36`). A host that needs no credential at all — loopback, ungated — is stated as the starting configuration, because it is the one that works with no setup.
10. **"Provisioned" has one test.** A machine that has never run this platform, following the install document only, reaches `curl -sS -o /dev/null -w '%{http_code}' http://127.0.0.1:3335/` → `200` and `scripts/ops/miadi-doctor.sh` → exit `0`, with zero steps taken that the document did not name. Any step an operator had to invent is a defect in the document, recorded as one.
11. **Host divergence is declared, not discovered.** `gaia`, `as` and `eury` run the same branch family from the same path and are not the same machine. Where they differ — install prefix, Python provenance, which remote `branch.main.remote` names — the difference is a stated entry the doctor reports, not a fact recovered from a failure an hour later.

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

- `packages/voice/src/producer.ts:79` selects the interpreter — `process.env.ASSEMBLY_VOICE_PYTHON || "/usr/bin/python3"`. Outside these specifications that variable appears **once in the entire repository**: on that line. `packages/voice/README.md:35-37` documents its siblings `ASSEMBLY_VOICE_HOST`, `ASSEMBLY_VOICE_SSH_USER` and `ASSEMBLY_VOICE_DEFAULT_PWD` and stops there. No `.env.example` entry, no ops document, no README names the one that decides which Python runs.
- `packages/voice/scripts/tts-generate.py:13` is a bare `import edge_tts`. **`edge-tts` appears in no requirements file.** All five in the tree were checked — `requirements.txt`, `llms/requirements.txt`, `lib/audio-pipeline-toolkit/requirements.txt`, `lib/coaia-narrative/llms/requirements.txt`, `runtime/hermes-agent/optional-skills/finance/dcf-model/requirements.txt` — and none names it.
- The only occurrence of a pin anywhere reachable from this checkout, `runtime/hermes-agent/pyproject.toml:156` (`edge-tts = ["edge-tts==7.2.7"]`), belongs to a **third-party submodule** — `.gitmodules` maps `runtime/hermes-agent` to `NousResearch/hermes-agent` — where it is an optional extra of an unrelated runtime. `git grep` does not reach it. It is not this platform's declaration and cannot be relied on as one.
- `scripts/voice-speak.sh:14-15` carries the one warning that mattered — *"PATH python3 here is anaconda's, and the same trap already cost this project once with edge_tts"* — inside a shell comment. It had already been paid for once. It was walked into a second time on 2026-08-05, because a warning is only documentation if it is read before the failure.
- `AGENTS.md` contains **zero** mentions of python, pip, venv, or edge-tts.
- `.env.example` omits `KV_REST_API_URL` and `KV_REST_API_TOKEN`. The production ledger path takes no fallback: `packages/voice/src/ledger.ts:70-71` casts both through `as string` and `getLedger()` (`ledger.ts:171-173`) constructs it unconditionally for every `app/api/voice/*` route. Because the cast hides the `undefined`, an unset key fails inside the Upstash client rather than at startup. A second consumer, `packages/voice/src/adapter.ts:105-114`, does guard on both and degrades to `redis = null` — so the two callers of the same credential disagree about whether it is optional.
- Three install prefixes are in play — `/etc/miadi`, `/etc/jgwill`, `~/.config/jgwill`. `scripts/ops/miadi-paths.sh:14-16` honours `MIADI_ETC` / `MIADI_MODE_FILE` / `MIADI_SERVER_SCRIPT` from the environment, so any prefix is reachable; its **defaults** and its `:19-23` legacy fallback cover only the first two. On `eury` neither default exists and nothing exports the override, so the live mode file — `~/.config/jgwill/miadi/mode`, content `prod` — is invisible to every ops script.
- `deploy/miadi-server/` holds the correct modern shape and is **untracked** (`git status --short` → `?? deploy/`). Its `miadi-server.sh:4-7` names a *different* repository — `miadi-project` — as source of truth and points readers at an `install.sh` that is **not present in this directory**. Whether that installer is meant to be vendored here or fetched from there is undecided, and the four files that are here cannot render themselves without it (`@MODE_FILE@` and `@PROJECT_DIR@` at `:11` and `:14` are unsubstituted placeholders).

### The structural reading

Every one of these is a note the house had already written to itself. None of them was gathered anywhere an arriving operator would pass. The platform therefore reproduces its own onboarding cost on every new host, and the cost is paid in the one currency that cannot be recovered — the hours of whoever arrived.

`gaia` conceals this: `import edge_tts` resolves there, so the platform appears provisioned. Whether that is an install or an accident of its PATH has not been measured — and that is the point. Only a host whose Python does *not* satisfy the import reveals that no provisioning contract exists. **A host that works, by whatever means, cannot tell you what it requires.**

---

## Structural Tension

**Current reality**: the platform runs where it already ran. A new host discovers the requirements one `500` at a time, and the knowledge of how to satisfy them lives in a shell comment, a JSON `"//"` key, and the memory of whoever suffered it last.

**Desired**: a new host is a followed procedure and a passing check.

The tension resolves at **the preflight**. It is the single artefact that converts a runtime discovery into a startup answer, and it is the reason the other phases can be sequenced calmly rather than under the pressure of a service that will not start.

A secondary tension runs beneath: the platform's knowledge is *written* but not *gathered*. Every fact needed on 2026-08-05 already existed in the repository. Resolving that is not an act of authorship but of collection — which is why Phase 4 is last and not first. A document written before the doctor exists would be another note in another file nobody opens.

---

## Path

### Phase 1 — Make the host answerable
Author `scripts/ops/miadi-doctor.sh`. It changes no behaviour and is therefore safe to land first, while carrying the most value: it converts a serial hunt into a single listing. Its decisive check runs the real TTS engine into a throwaway directory and asserts a real MP3 appears — two seconds, no server, no token, no ledger.

### Phase 2 — Declare the Python contract
Add `packages/voice/requirements.txt` (`edge-tts>=7.2.7`). Authorize the install command in `AGENTS.md` and `packages/voice/README.md`, including *why* `--break-system-packages` is correct here: it writes to the user site and touches no distro-managed file. Change `scripts/voice-speak.sh` to honour `${ASSEMBLY_VOICE_PYTHON:-/usr/bin/python3}` so both callers move together.

### Phase 3 — Make absence look like absence
Phases 1 and 2 make the host answerable about Python. This phase closes the second family of failures, where a missing value does not read as missing: a bare `${VAR}` arrives as a 26-character literal that is merely non-empty, an unset `HOSTNAME` silently supplies the security boundary, and an unrendered `@MODE_FILE@` placeholder becomes a path. Each is corrected the same way — by making the declaration explicit rather than inferred. `.env.example` grows from 8 keys to the set the code actually reads; every config moves to the `${VAR:-}` form; the loopback bind becomes a stated setting in the unit rather than a property of an unset variable; and `deploy/miadi-server/` is either committed with its installer or its `install.sh` is declared to live in `miadi-project` and fetched. Nothing here changes behaviour on a correctly configured host — it changes what an incorrectly configured host says.

### Phase 4 — Gather it into one document
Write `INSTALL.md` and link it from `README.md` and `AGENTS.md`. Lift the anaconda warning out of the shell comment into it.

---

## Related Specifications

| Specification | Path | Relationship |
|---|---|---|
| North — session closing | `../north/SPEC.md` | Same session, same ceremony `ceremony:1785949826444:6gz3g`; this spec is one of the artefacts that closing produced |
| voice-mcp | `../voice-mcp/voice-mcp.spec.md` | The client whose launch failure opened this inquiry (`miadisabelle/mightyeagle#12`) |
| Voice/episode binding | `../voice-episode-binding/voice-episode-binding.spec.md` | The capability a provisioned host is provisioned *for* |
| Chronicle URI scheme | `../miadi-chronicle-dsl/SPEC.md` | Defines the `miadi-chronicle://` form used in these headers (`:29`) |
| MCP server master | `../mcp-server/00-mcp-server-master.spec.md` | The `${VAR}` expansion hazard and loopback-vs-tunnel defaults govern every MCP `env` block |
| Hermes-agent runtime | `../hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` | Runtime boundary; the submodule carrying the only reachable `edge-tts` pin |
| tide-runtime | `../tide-runtime/00-tide-runtime-master.spec.md` | The second service unit on a provisioned host; shares the interpreter-ambiguity problem |
| Episode addressing | `../episode-addressing/episode-addressing.kin.md` | Voice publishes bind to episodes; provisioning is what makes that binding possible at all |
| Ceremony hub | `../ceremony/00-ceremony-hub.spec.md` | Provisioning failure recorded as ceremony rather than as private repair |
| Relational context | `./service-provisioning.kin.md` | Why this was found by two agents and not one |
| Current state | `./STATUS.md` | What is true on `eury` today |

---

## Non-Goals

- This spec does not standardise the *audio pipeline* under `scripts/setup-audio-pipeline.sh`. That is a different path (Google Cloud TTS, port 3000) and its conflation with the voice portal is itself a documentation defect, noted but not resolved here.
- This spec does not choose a container or image strategy. `miadisabelle/mightyeagle#9` targets the same host and the same beta surface, and containerisation would make provisioning declarative by construction. The relation runs one way: the preflight's check list is the enumeration an image would encode, so Phase 1 feeds #9 whether or not #9 is ever built. Nothing here assumes it will be.
- This spec does not pin the runtime version for a host. It observes that the pins that exist do not agree: ten `packages/*` manifests declare `engines.node` at three different floors — `>=18.17` (`packages/ava8-core/package.json:55`), `>=20` (`packages/voice/package.json:48`), `>=20.19` (`packages/node-service-kit/package.json:45`) — while the root `package.json` declares neither `engines` nor `packageManager`, and no `.nvmrc`, `.node-version` or `.tool-versions` exists anywhere in the tree. A published package's floor is not a host's install target. The choice belongs to whoever owns the deployment contract.
- This spec does not decide whether `rispecs/CLAUDE.md`'s *Active Domain Folders* table should be maintained. That table omits this folder and roughly a dozen siblings; adding one row would make the omission look deliberate. It is its own decision.
