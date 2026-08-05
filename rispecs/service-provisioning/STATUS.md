# Service Provisioning — Status

**As of**: 2026-08-05
**Host measured**: `eury` (`/usr/local/src/mightyeagle`)
**Episode**: `miadi-chronicle://2026-07-20-episode-290-gaia-and-eury`
**Issues**: `miadisabelle/mightyeagle#13`, `miadisabelle/mightyeagle#12`

---

## Phase status

| Phase | State | Note |
|---|---|---|
| 1 — preflight doctor | **Not started** | `scripts/ops/miadi-doctor.sh` does not exist; check list drafted in `miadisabelle/mightyeagle#13` |
| 2 — Python contract | **Not started** | `packages/voice/requirements.txt` absent; `voice-speak.sh` still hardcodes the interpreter |
| 3 — complete declarations | **Partial** | `etc/mcp-config-voice-eury.json` corrected; `etc/mcp-config-voice.json` still carries the hazard |
| 4 — INSTALL.md | **Not started** | No `INSTALL.md` or `docs/install.md` in the tree |

---

## What is true on `eury` right now

### Working
- `@miadi/voice-mcp@0.3.2` starts under every launch shape and serves six tools (`miadisabelle/mightyeagle#12`, commit `7e67ecb2`).
- Two voices published to episode 290 through the full MCP chain — ids `5f8d8de0-ab71-48ab-9777-cef475c2c0f0` and `5c32a242-daba-4372-83cd-84f78320a624`, both `fr-FR-DeniseNeural`.
- `miadi-server.service` active, bound `127.0.0.1:3335`, health 200.
- Chronicle medicine wheel reachable at `http://127.0.0.1:8040` (200).

### Standing workaround — **not an install**
```bash
/usr/bin/python3 -m pip install --user --break-system-packages edge-tts
# → /home/mia/.local/lib/python3.12/site-packages/edge_tts , 7.2.8
```
This satisfies `packages/voice/src/producer.ts:79`'s default interpreter and respects the anaconda ruling at `scripts/voice-speak.sh:14-15`. **No document in the repository authorizes it.** It must be replaced by whatever Phase 2 declares, and this entry removed when it is.

### Reverted, deliberately
`ASSEMBLY_VOICE_PYTHON=/opt/anaconda3/bin/python3` was set in `.env` and reverted within the same session. It appeared to work and is the exact trap `scripts/voice-speak.sh:14-15` warns about. **Do not re-apply it.** `.env` currently carries no `ASSEMBLY_VOICE_PYTHON`.

### Config hazard, corrected here and outstanding elsewhere
- `etc/mcp-config-voice-eury.json` — **corrected**: defaults to loopback (`${MIADI_API_URL:-http://127.0.0.1:3335}`, ungated, needs no token) and uses `${MIADI_API_TOKEN_WRITER:-}` so an unset credential arrives empty rather than as the literal string.
- `etc/mcp-config-voice.json` — **outstanding**: `:9` still writes a bare `${MIADI_API_TOKEN_WRITER}`, and `:6` writes `${$MIADI_SRC}`, which cannot expand under any shell semantics.

### Undeclared but load-bearing
Verified absent from `.env.example` while required by running code:
- `KV_REST_API_URL`, `KV_REST_API_TOKEN` — `packages/voice/src/ledger.ts:70-71`, no fallback path
- every `ASSEMBLY_VOICE_*` key, including `ASSEMBLY_VOICE_PYTHON`
- `MIADI_CHRONICLE_ROOT` is **not** in `eury`'s `.env` despite `CLAUDE.md` describing it as defined there — it currently resolves from the shell environment or from `@miadi/voice-mcp`'s own default

### Prefix drift
- `scripts/ops/miadi-paths.sh:14-23` resolves `/etc/miadi/mode`, falling back to `/etc/jgwill/miadi/mode`. **Neither exists on `eury`.**
- The live mode file is `~/.config/jgwill/miadi/mode`, content `prod`.
- Consequence: `scripts/ops/miadi-refresh.sh` reads `MODE="dev"` here and would skip the production build; its `PROJECT_DIR` default `/a/src/Miadi-18` does not exist on this host.
- `deploy/miadi-server/` carries the correct topology, is **untracked**, and its `miadi-server.sh:5-8` refers to an `install.sh` that is not in the directory.

### Protected by omission, not by declaration
`package.json` starts the server with `next start -H ${HOSTNAME:-127.0.0.1}`. The unit's `Environment` carries only `PATH`, so `HOSTNAME` is unset and the bind stays on loopback. Exporting `HOSTNAME` into the service environment would bind a public interface, at which point any peer sending `Host: localhost` walks through `lib/api-gate.ts`. Currently correct by accident.

---

## Not yet verified

- Whether target distributions other than `eury` ship Python 3.12 — only this host was measured.
- Whether `gaia`'s `edge_tts` reaches `/usr/bin/python3` by install or by coincidence of its PATH.
- Whether any host besides `eury` carries the `~/.config/jgwill` prefix.
