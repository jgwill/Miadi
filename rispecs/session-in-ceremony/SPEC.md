# A session takes its place in a ceremony

> Kin: `session-in-ceremony.kin.md` · State: `STATUS.md` · Issue: jgwill/Miadi#1124
> For another launcher: `launchers.spec.md`. Drawings: Episode 583 (miadi-chronicle://583), `diagrams/`.

## Intent

A session of an agent does a ceremony's work. The ceremony can say which sessions took part, and a session can say where its work belongs. Nobody writes that list by hand afterwards.

Guillaume's reason, 2026-12-25: a session is part of a relational practice, approached with respect and humility.

## Desired state

1. **A session started for a ceremony knows it.** Its environment, its binding line and its first context name the ceremony.
2. **It writes its own place, once,** with its own account's key. After a restart the same line works again.
3. **The page of a ceremony lists its sessions:** whose voice, which role, running or finished, and the address to open each one.
4. **A session's record names its ceremonies.**
5. **Its place opens nothing.** Whoever may read the ceremony reads the list. A participation says that a session takes part, and never what was said in it.

## The record

The record is the wheel's `Participation` (jgwill/medicine-wheel#198), one line for one session in one ceremony. The line is never rewritten. A change is a correction kept beside it, with who made it and why (jgwill/medicine-wheel#200).

| field | what it says |
|---|---|
| `session` | the session's id, agent, computer, account, folder, tmux name and the line that brings it back |
| `speaks_as` | whose voice the session carries: the account that wrote the line, unless an administrator names another |
| `role` | `worker`, `witness`, `coordinator`, `companion` |
| `origin` | `named` at the launch, `default`, `moved` from another ceremony, `routed` by someone else |
| `state` | one of the seven states drawn in Episode 583 |
| `joined_at`, `left_at` | its hours |

## Its life

| what happens | the state becomes | written by |
|---|---|---|
| the session starts for the ceremony | `Joined` | the session |
| its first prompt | `Working` | the session |
| it waits for a person | `Waiting` | the session, when it says so |
| it ends | `Suspended`, with `left_at` and what brings it back | the session's end hook |
| it ends before its first prompt | stays `Joined`, with `left_at` | the session's end hook |
| it comes back, after a restart too | `Working`, `left_at` removed, no second line | the session |
| its work is back in the circle | `Returned` | the session, in one line that says what came back |
| the ceremony is done with it | `Closed` | whoever holds that act |

`Proposed` is a place nobody has taken yet. No code writes it today.

## Who reads and who writes

- **Reading the list** follows `lib/ceremony-access.ts`, with no second rule.
- **Taking part** asks for a role that writes in ceremonies and for a seat that reads this one. A closed ceremony takes no new session.
- **Changing a line** belongs to the voice it carries, or to an administrator.
- **The folder, the resume line and the inventory record** of a session go to its own voice, an administrator and the system. Another reader does not get them.
- **The address opens** for a reader whose cockpit shows that account, by the rule that already opens a `miadi-tmux://` address. The others can copy it.

## The doors

| door | what it does |
|---|---|
| `GET /api/ceremony/{id}/participations` | the list, `can.join` with `can.why`, and `seats`: for each line its address, its voice and whether it opens for this reader |
| `POST /api/ceremony/{id}/participations` | writes a place. `origin: "named"` is written once for a session and a voice |
| `PATCH /api/ceremony/{id}/participations` | says where the session is now, with a reason |
| `GET /api/participations?session_id=` | every ceremony of one session that the caller may read |

## Scenarios

- **A session for a ceremony.** A person types `mct new T8 <name> "<first prompt>" --ceremony miadi-ceremony://<id>`. `mct` asks whether this account may take part. It may, so the session starts, writes its place and begins. The ceremony's page shows it as running.
- **A ceremony that is not open to the account.** `mct` says so in a sentence, and starts nothing.
- **The computer restarts.** The session comes back with the same id. It asks to join, finds the line it wrote and works again.
- **A guest reads the ceremony.** The guest sees who took part and in which role. No folder and no cockpit icon is shown to them.
