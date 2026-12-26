# How a launcher gives a session its place in a ceremony

> One page, for whoever starts agent sessions with something else than `mct`: `asgo`, a script, another program. Master: `SPEC.md`.

## The short way

Start the session with `mct` 0.31.0 or newer, and pass it two words:

```bash
mct new <team> <name> "<first prompt>" --ceremony <id> [--role worker|witness|coordinator|companion]
```

`<id>` is the ceremony's whole id, or its address `miadi-ceremony://<id>`. `mct` asks Miadi whether this account may take part. When it may not, it says why and starts nothing. An older `mct` answers `Unknown option --ceremony` and starts nothing. Repeat `--ceremony` for several: each is asked, one that refuses starts nothing, and `MIADI_CEREMONY` holds the ids separated by commas.

A Claude Code session then writes its place itself, when it loads the plugin `miadi-session-observability` 0.1.70 or newer. Without that plugin nothing is written.

## The long way

A launcher that does not use `mct` sets two variables for the agent it starts, and for nothing else:

```bash
MIADI_CEREMONY=<id> MIADI_CEREMONY_ROLE=worker claude …
```

An agent with no hook that writes its place (Codex, Hermes and pi today) is written by its launcher, with the four calls below.

| when | call | body |
|---|---|---|
| before the start | `GET /api/ceremony/<id>/participations` | none. Read `can.join`. When it is false, print `can.why` and start nothing |
| the session started | `POST /api/ceremony/<id>/participations` | `{"session": {"session_id", "agent", "host", "account", "tmux", "cwd", "resume_command"}, "role": "worker", "origin": "named", "state": "Joined", "joined_at"}` |
| its first prompt | `PATCH` on the same door | `{"participation": "<the id POST gave>", "state": "Working", "reason": "The session received its first prompt"}` |
| it ended | `PATCH` on the same door | `{"participation", "state": "Suspended", "left_at", "resumption": "<the line that brings it back>", "reason": "The session ended"}` |

- **`session_id`** is the agent's own id, the one its resume line takes. It is what makes the place unique: the same `POST` asked twice answers `200` with `existing: true` and writes nothing.
- **`account`** is the login name on that computer. With `host` and `tmux` it makes the address `miadi-tmux://<account>@<host>:<session>`.
- **When it comes back**: `PATCH` with `"state": "Working", "left_at": null, "resumption": null`.
- **When its work is back in the circle**: `PATCH` with `"state": "Returned"`, and one line in `reason` that says what came back.

## With whose key

Each call carries `Authorization: Bearer <key>`. The key is the one of the account the session runs in: `MIADI_ACCOUNT_TOKEN`. The session then speaks as whom that key names, and as nobody else. `MIADI_PERSON_TOKEN` is a person's own sign-in, with all their rights: no session signs with it, and an account with no key of its own takes no place. A launcher never borrows another person's key.

A key travels over `https`, or over plain `http` to the same computer. The address of Miadi is `MIADI_API_URL`. A ceremony is known to the Miadi that holds it: a computer with a Miadi of its own answers "not found" for a ceremony held elsewhere.

## What Miadi answers

| answer | what it means | what the launcher does |
|---|---|---|
| `201` | the place is written | keep `participation.id` |
| `200`, `existing: true` | this session already has its place here | keep that id, write nothing more |
| `401` | the key is not known | say so, start nothing |
| `403` | the account may not take part | print the sentence, start nothing |
| `404` | no such ceremony here | print it, start nothing |
| `409` | the ceremony is closed | print it, start nothing |

After the start, a refusal never stops the session: it works without its place, and the launcher says so once.

## What is never sent

No prompt, no reply, no title made from them. A `reason` is a sentence about the session's state. A place opens nothing to anyone.
