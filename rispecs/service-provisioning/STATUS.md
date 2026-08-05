# Service Provisioning — Status

**As of**: 2026-08-05
**Host measured**: `eury` (`/usr/local/src/mightyeagle`)
**Episode**: `miadi-chronicle://2026-07-20-episode-290-gaia-and-eury`
**Issues**: `miadisabelle/mightyeagle#13`, `miadisabelle/mightyeagle#12`

Phases are **defined** in `./00-service-provisioning-master.spec.md` § Path. This
file carries only their **state**.

---

## Phase state

| Phase | State |
|---|---|
| 1 — preflight doctor | **Not started.** `scripts/ops/miadi-doctor.sh` does not exist; its check list is drafted in `miadisabelle/mightyeagle#13` |
| 2 — Python contract | **Not started.** `packages/voice/requirements.txt` absent; `voice-speak.sh` still hardcodes the interpreter |
| 3 — make absence look like absence | **Partial.** One of the four items landed — see the config-hazard entry below |
| 4 — INSTALL.md | **Not started.** No `INSTALL.md` or `docs/install.md` in the tree |

---

## What is true on `eury` right now

### Working
- `@miadi/voice-mcp@0.3.2` starts under every launch shape and advertises six tools, of which **five are live** — `voice_episode_closing_status` returns isError `not implemented` (`etc/mcp-config-voice-eury.json:8`) (`miadisabelle/mightyeagle#12`, commit `7e67ecb2`).
- Two voices published to episode 290 through the full MCP chain — ids `5f8d8de0-ab71-48ab-9777-cef475c2c0f0` and `5c32a242-daba-4372-83cd-84f78320a624`, both `fr-FR-DeniseNeural`.
- `miadi-server.service` active, bound `127.0.0.1:3335`, health 200.
- Chronicle medicine wheel reachable at `http://127.0.0.1:8040` (200).

### Standing workaround — **not an install**
```bash
/usr/bin/python3 -m pip install --user --break-system-packages edge-tts
# → /home/mia/.local/lib/python3.12/site-packages/edge_tts , 7.2.8, on Python 3.12.3
```
This satisfies `packages/voice/src/producer.ts:79`'s default interpreter and respects the anaconda ruling at `scripts/voice-speak.sh:14-15`. **No document in the repository authorizes it.** It must be replaced by whatever Phase 2 declares, and this entry removed when it is.

### Reverted, deliberately — the model for Desired State #8
`ASSEMBLY_VOICE_PYTHON=/opt/anaconda3/bin/python3` was set in `.env` and reverted within the same session. It appeared to work and is the exact trap `scripts/voice-speak.sh:14-15` warns about. **Do not re-apply it.** `.env` currently carries no `ASSEMBLY_VOICE_PYTHON`.

### Config hazard — one file corrected, four forms outstanding in another
- `etc/mcp-config-voice-eury.json` — **corrected**: defaults to loopback (`${MIADI_API_URL:-http://127.0.0.1:3335}`, ungated, needs no token) and uses `${MIADI_API_TOKEN_WRITER:-}` so an unset credential arrives empty rather than as the literal string.
- `etc/mcp-config-voice.json` — **outstanding**: **four** bare `${VAR}` forms, `:9` through `:12` (`MIADI_API_TOKEN_WRITER`, `MIADI_CHRONICLE_ROOT`, `MW_API_URL`, `ASSEMBLY_VOICE_AUDIO_DIR`). Only the first was diagnosed on 2026-08-05 because a bad token answers `401` loudly; an unexpanded path answers nothing and becomes a directory named `${MIADI_CHRONICLE_ROOT}`. Separately, `:6` writes `${$MIADI_SRC}`, which cannot expand under any shell semantics.

### Declared somewhere, absent from the file an operator copies
`.env.example` carries **8** key names; `eury`'s live `.env` carries **110**. The example file is not a subset of the contract — it is a different, much smaller document. Verified absent from `.env.example` while required by running code:

- `KV_REST_API_URL`, `KV_REST_API_TOKEN` — declared in `packages/voice/README.md:34-36`, absent from `.env.example`; the production ledger path takes no fallback (`packages/voice/src/ledger.ts:70-71`, reached through `getLedger()` at `:171-173`), while `packages/voice/src/adapter.ts:105-114` guards on both and degrades to `redis = null`
- `ASSEMBLY_VOICE_HOST`, `ASSEMBLY_VOICE_SSH_USER`, `ASSEMBLY_VOICE_DEFAULT_PWD` — declared in `packages/voice/README.md:36-37`, absent from `.env.example`
- `ASSEMBLY_VOICE_PYTHON` (`producer.ts:79`), `ASSEMBLY_VOICE_ROOT` / `ASSEMBLY_VOICE_AUDIO_DIR` / `ASSEMBLY_VOICE_MESSAGES_FILE` (`packages/voice/scripts/tts-generate.py:16-18`), `ASSEMBLY_VOICE_KV_PREFIX` (`ledger.ts:24`) — declared nowhere at all
- `MIADI_CHRONICLE_ROOT` is **not** in `eury`'s `.env` despite `CLAUDE.md` describing it as defined there — it currently resolves from the shell environment or from `@miadi/voice-mcp`'s own default

### Prefix drift
- `scripts/ops/miadi-paths.sh:14-16` honours `MIADI_ETC` / `MIADI_MODE_FILE` / `MIADI_SERVER_SCRIPT` from the environment; its defaults and its `:19-23` legacy fallback resolve `/etc/miadi/mode` then `/etc/jgwill/miadi/mode`. **Neither exists on `eury`**, and nothing exports the override.
- The live mode file is `~/.config/jgwill/miadi/mode`, content `prod` — invisible to every ops script.
- Consequence: `scripts/ops/miadi-refresh.sh` reads `MODE="dev"` here and would skip the production build; its `PROJECT_DIR` default `/a/src/Miadi-18` does not exist on this host.
- `deploy/miadi-server/` carries the correct topology and is **untracked** (`git status --short` → `?? deploy/`). Its `miadi-server.sh:4-7` names the `miadi-project` repository as source of truth and points at an `install.sh` **not present in this directory**; `@MODE_FILE@` and `@PROJECT_DIR@` at `:11` and `:14` remain unsubstituted placeholders.

### Protected by omission, not by declaration
`package.json:18` starts the server with `next start -H ${HOSTNAME:-127.0.0.1} -p ${PORT:-3335}`. **Both** the bind address and the single public port are unset-variable defaults. The unit's `Environment` carries only `PATH`, so the bind stays on loopback. Exporting `HOSTNAME` into the service environment would bind a public interface, at which point any peer sending `Host: localhost` walks through `lib/api-gate.ts`. Currently correct by accident.

---

## Not yet verified

- Whether target distributions other than `eury` ship Python 3.12 — only this host was measured.
- Whether `gaia`'s `edge_tts` reaches `/usr/bin/python3` by install or by coincidence of its PATH. The spec's reading does not depend on the answer.
- Whether any host besides `eury` carries the `~/.config/jgwill` prefix.
