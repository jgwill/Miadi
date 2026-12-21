---
name: miadi-hosts
description: The factory's hosts and how they relate - gaia (Guillaume's factory, jgwill/Miadi), eury (Jerry's machine, the fork miadisabelle/mightyeagle at miadi.gmusicassembly.com) and ilex (the one medicine wheel). Load BEFORE answering anyone about a Miadi site, a sign-in, a token, a companion seat, tide's mode or the chronicle on another machine; when you start a session and need to know which host you are on; and before moving work between jgwill/Miadi and the fork (a PR up, a PR down, a pull of the chronicle). Triggers on "eury", "gmusicassembly", "mightyeagle", "Jerry's machine", "his site", "which host", "Unknown or revoked token", "observer mode", "the fork", "upstream", "ilex".
---

# The factory's hosts: gaia, eury, ilex

Earned 2026-11-25. The factory mail seat on gaia answered Jerry (Gérico) about miadi.gmusicassembly.com without knowing that site runs on another machine. It told him his token was the platform's writer key, which was wrong (factory mail uids 211 and 213). Guillaume: "your awareness of the other machine might have caused that ... they know they are on Gaia, but if they start on eury, they need to know they start on eury, and they need to understand the relationship of both systems."

Every fact below carries the date it was measured. Before you rely on one, measure it again with the command beside it, and correct this file when it has moved (last section).

## Which host am I on

`hostname` answers `gaia`, `eury` or `hu`. On ilex, an Android phone under Termux, `$PREFIX` contains `com.termux`.

## The three hosts (measured 2026-11-25)

| | gaia | eury | ilex |
|---|---|---|---|
| whose | Guillaume's (William's) | Jerry's machine. He is `gmusic`, uid 1000 | Guillaume's phone |
| the factory runs as | `mia` | `mia` | (no factory) |
| code | jgwill/Miadi `main`, `/a/src/Miadi` → `/a/src/Miadi-18` | the fork miadisabelle/mightyeagle `main`, `/usr/local/src/mightyeagle`. Remotes: `origin` is the fork, `upstream` is jgwill/Miadi | `$HOME` is a jgwill/eury checkout (see below) |
| public site | https://miadi.sanctuaireagentique.com (also `mcp.`, `preview.`, `ecrire.`, `explorer.`), through the `gaia` Cloudflare tunnel of user mia | https://miadi.gmusicassembly.com, Jerry's domain, through a cloudflared tunnel run by user `gmusic` | (none) |
| service | `miadi-server.service` on :3335, `miadi-connector.service` on :3337 (user units) | `miadi-server.service` on 127.0.0.1:3335 (user unit of mia) | the medicine wheel on 127.0.0.1:8040 |
| the wheel | read directly at ilex's tailnet address, `MIADI_CHRONICLE_MW_URL` in `/etc/miadi/miadi.env` (since 2026-12-13, jgwill/Miadi#1279); `127.0.0.1:8040` is a socat fallback forward (jgwill/eury `scripts/gaia/`) | ssh forward `-L 127.0.0.1:8040:localhost:8040 ilex` | the wheel itself, `next start -H 0.0.0.0 -p 8040` from jgwill/eury `bin/ensure-miadi-workbench.sh` |
| sign-in tokens | `/srv/miadi/identity/credentials.jsonl` | its own `/srv/miadi/identity/credentials.jsonl` | |
| chronicle | `/srv/miadi/episodes/miadi-chronicle`, and the bare repository `/srv/git/jgwill/episodes.git` that every clone pushes to | its own clone at `/srv/miadi/episodes/miadi-chronicle`, origin `ssh://gaia.tail3b11eb.ts.net/srv/git/jgwill/episodes.git` | |
| tide | `controller` | `observer` | |

To check which host answers a public address, compare build IDs: `cat <checkout>/.next/BUILD_ID` on each host. Then `curl -s -o /dev/null -w '%{http_code}' https://<site>/_next/static/<id>/_buildManifest.js` answers 200 only on the host that built that ID.

## HU, a worker in Gaia's cockpit (2026-12-18)

- HU runs `miadi-tide` in Guillaume's `jgi` account. Measured from Gaia as `mia` with `ssh -o BatchMode=yes -o StrictHostKeyChecking=yes jgi@hu 'hostname -s; id -un; tide doctor --require-daemon'`.
- The wheel records `jgi@hu` alongside `jgi@gaia` for Guillaume. Gaia's service environment declares `MIADI_TIDE_SSH_ACCOUNTS=jgi@hu`. The cockpit lists and reaches existing sessions according to the person's own, full-trust or witness capability (jgwill/Miadi#1313). The kit describes enrollment in `packages/miadi/deb/README.md` (jgwill/miadi-orchestration-kit#260).
- Mia's account there is a worker too since 2026-12-21: `tide service install --now` as `mia` on HU, then `tide doctor --require-daemon` answered READY 0.9.135. It had no tmux session that day.
- **Accounts Gaia only reads** (jgwill/Miadi#1321): `MIADI_TIDE_SSH_OBSERVE=mia@hu mia@eury`. The cockpit lists their sessions to who holds a relation, and refuses every keystroke there, from anyone. Who may type into sessions on eury, Jerry's machine, is Guillaume's to say, so eury stays in this list. `mia@eury` answered READY 0.9.129 with 17 panes on 2026-12-21. `jgi@eury` does not exist: `ssh jgi@eury` is refused and `getent passwd jgi` on eury answers nothing.
- Ilex's SSH session reported `localhost` and an Android application-account user on 2026-12-18. A stable device-bound account identity is tracked in jgwill/medicine-wheel#208.

## ilex, eury's repository and gmtermux (2026-12-13)

Guillaume, 2026-12-13: "we're not working on GM Termux anymore, ilex clones jgwill/eury".

- **ilex's `$HOME` is a jgwill/eury checkout** on `main` (jgwill/eury#7). Work on ilex's services, or on how gaia reaches them, goes to jgwill/eury. miadisabelle/gmtermux is retired. On ilex its old checkout (`home-old`) still serves the portals.
- **On gaia, eury is committed in `/opt/eury`.** The kit's commit hook refuses the second clone `/workspace/repos/jgwill/eury`. When `/opt/eury` sits on a session's branch, merge that branch into `main` (it holds no surprise for the other device), push `main`, and leave `/opt/eury` on `main`.
- **Bring ilex to the new `main`:** `sudo -n -u mia ssh ilex 'cd ~ && git status --short --untracked-files=no && git pull --ff-only origin main'`. Never switch branches or stash in ilex's `$HOME`: services run from it. Rebuild the wheel with eury's `scripts/mw-fw-upgrade.sh` only when its source changed.
- **ssh to ilex as `mia`.** mia's `~/.ssh/config` rides the tailnet (`~/.ssh/config.d/ilex-endpoint.conf`). jgi's `Host ilex` resolves to `ilex.jgwill.com` on port 8022, unreachable on 2026-12-13.
- **gaia's forwards to ilex** (`ilex-tunnel@{mw,fw,prec}`, mia's user units): socat from `127.0.0.1:8040/8031/8768` to ilex's tailnet address, one TCP connection per request. Source and install: jgwill/eury `scripts/gaia/` and `docs/miadi-workbench.md` (jgwill/eury#25). `ILEX_TUNNEL=ssh` in mia's `~/.config/ilex-endpoint.env` brings SSH back.

## How the two factories relate

- **One wheel.** Both factories reach the ilex wheel, so a person is the same person on both. "Jerry (Gerico)" is `node:human:1793984994409:gwdamn`. "gmusic (Jerry's label)" is `node:human:1793570069310:y730vf`, role admin.
- **Separate token stores.** A token is kept, hashed, on the host where it was issued (`lib/identity.ts`, `MIADI_IDENTITY_DIR`).
  - Eury's store began as a copy of gaia's. On 2026-11-25 it held 151 credentials, the latest from 2026-11-08, against gaia's 163.
  - A token issued on gaia before 2026-11-08 works on both sites. A later one works only on gaia. This is why Jerry's own tokens (issued 11-13, 11-14 and 11-24) were refused on eury, while gmusic's token from 11-02 works.
  - Nothing synchronizes the two stores.
- **The same variables, copied.** Eury's `/usr/local/src/mightyeagle/.env` was copied from gaia's.
  - `MIADI_URL_BASE` names eury's own site.
  - `MIADI_CHRONICLE_URL_BASE`, `MIADI_WRITING_HOST` and `MIADI_EXPLORER_HOST` still name gaia's sanctuaireagentique hosts.
  - `MIADI_MAIL_FROM` is the factory's shared address, so mail sent from eury comes from the same mailbox.
- **A companion seat opens on the host that serves the page.** `app/api/tide/companion/route.ts` calls `openCompanion` of `@miadi/tide` on that host, in that host's chronicle clone. On 2026-11-25, the Episode 256 companion of eury's site was refused by eury's own tide in observer mode, and gaia's audit and tmux showed nothing from Jerry's persons. The refusal reads "On gaia run: tide mode controller" on every host, because the text is written into the route (defect H1 below).
- **Eury announces its sessions itself (ASGO / ASCO, 2026-11-28).**
  - Jerry's agents built a notification layer on eury, as gmusic: ASGO for Claude sessions in tmux with Remote Control, ASCO for Codex threads in the daemon.
  - Each new session gets one line in `~/.miadi/session-registry.jsonl`, and a watcher catches missed ones every minute.
  - Each session is mailed through msmtp, from gmusic@jgwill.com to Sugi, who checks the session exists before recording it.
  - Its launcher is `mct` from `@miadi/chronicle-tui` 0.26.0.
  - The documentation and an audio presentation are in the chronicle at `_staging_for_new_episodes/mail-presence-261120/received/261129-gerico-asgo-asco/`. The two videos are miadi-review:287a3842-4b38-4a41-95f7-88ade41c848d and miadi-review:23317c2d-f317-4865-90de-ad62eaaa76a1.
  - A seat on gaia that starts work concerning eury does not appear in that registry.
- **Two chronicles, one repository.** Eury's clone pulls from and pushes to gaia's bare repository. Nothing pulls it on a schedule. On 2026-11-25 it was 22 commits behind and held 13 uncommitted entries. A seat on eury reads only what was pulled there, and its own files reach gaia only when someone commits and pushes them.
- **Code moves through the fork.**
  - Eury runs the fork's `main` as it was last **built**, not as it was last pulled. Read both: `git log -1` in `/usr/local/src/mightyeagle`, and `.next/BUILD_ID` with the start time of `miadi-server.service`. On 2026-11-25 the checkout was at `e396facb`. On 2026-11-28 it was at `ef609347`: the seat `t8-eury-upstream` received upstream on 11-27 and did not build. The site still served the build of 2026-11-24 (`QGW5L_EcS4yyZlfmpm9HG`), and four uncommitted tracked edits in the checkout held the rebuild, because a build ships them.
  - Upstream work, such as the episode comments of jgwill/Miadi#1093, reaches eury only after the fork receives upstream `main` ("merge: receive upstream main into fork"), then eury pulls and rebuilds.

## Who holds what

- **Guillaume:** gaia; jgwill/Miadi; the wheel on ilex; the `gaia` tunnel and the sanctuaireagentique.com zone; which features reach production; who may type into sessions (tide's mode).
- **Jerry:**
  - his machine;
  - the domain gmusicassembly.com and its tunnel;
  - his own packages and engines, such as `jamai-core` and `Gerico1007/assembly-emotion-render`;
  - his agents, such as Sugi and JamAI;
  - his review of what is proposed to the fork.

  His GitHub account `Gerico1007` has `write` on miadisabelle/mightyeagle (measured 2026-11-25).
- **The factory's account `mia` on eury** runs his site, its tide and the witness seat (Mia, session `6ad00fd4`).

Guillaume's intention, 2026-11-25: Jerry becomes able to contribute to this factory, open it, understand it, and one day own his own factory, built on this one and helping it evolve through its packages.

## Two loops of pull requests

- **Up, from the fork to jgwill/Miadi.** Work done with Jerry's sessions, or about them, becomes a PR to jgwill/Miadi. Example: jgwill/Miadi#1094 (the ava8 family holds an acted voice clip to its engine's record), mapped in miadisabelle/mightyeagle#35.
- **Down, from here to the fork.** A specification made here becomes a PR into miadisabelle/mightyeagle, assigned to `Gerico1007`, which he reviews with his agent. Example: miadisabelle/mightyeagle#36, the `rispecs/voice-emotion-render` specifications.
- **Asking him.** A review request is a question to Jerry. He has one open question at a time on any channel, so before assigning one, read "Who else writes to Jerry" in the chronicle, at `_staging_for_new_episodes/stcmastery-plugin-structure-atelier-jerry-near-the-loop-261104/mentorship-topics.md`.

## Variables that mislead

- `MIADI_PERSON_TOKEN` is a person at a terminal (jgwill/Miadi#937).
- `MIADI_API_TOKEN_WRITER` is the platform's shared writer token on gaia.
- In `/home/gmusic/.env` on eury, both names are set, and `MIADI_API_TOKEN_WRITER` holds a person's token: gmusic's credential "eury_gmusic_terminal_chronicle_tui_261102 (by Guillaume)" (2026-11-25).
- Before you call a value by its variable name, find the credential it matches. Retiring the old name on eury waits for Guillaume.

## Known defects (2026-11-25), tracked in jgwill/Miadi#1098

- **H1.** The 423 refusal of `app/api/tide/companion/route.ts` and `app/api/tide/agents/open/route.ts` says "On gaia run: tide mode controller" on every host. It should name the host that answered.
- **H2.** Eury's `.env` names gaia's hosts in `MIADI_CHRONICLE_URL_BASE`, `MIADI_WRITING_HOST` and `MIADI_EXPLORER_HOST`.
- **H3.** The token stores of gaia and eury are not synchronized, and no page says which host a token belongs to.
- **H4.** Eury's chronicle clone has no scheduled pull, and its seats' files reach gaia only by hand.
- **H5.** `MIADI_API_TOKEN_WRITER` names a person's token in gmusic's `.env`.

## Answering a person about a site

1. Name the host behind the address, using the build ID check above.
2. Read that host's facts, over ssh for eury (`ssh eury`, BatchMode works from gaia as mia). Print variable names and hostnames only, never a value that is a secret.
3. Answer from what you measured, with the date, and say which host each fact belongs to.
4. Leave to Guillaume anything that changes who may type into sessions on a host, issues a token, or names a host.

## Keeping this skill true

When a fact here has moved, correct it here, in the same turn, with its date and the command that measured it. Add a host the day the factory runs on one. The mail seat (`skills/miadi-factory-mail`) and the witness seat on eury read this file before answering about either site.
