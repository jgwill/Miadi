# IronSilk QMD Coverage Pass for Tide Runtime #326

> **History note (2026-09-29):** this records the 0.7.0 surface as it shipped under the
> `hnavig` CLI and the `hermes-navigator` PyPI name. Both were replaced: the CLI is `tide`
> and the package is `ironsilk` (jgwill/Miadi#359, jgwill/Miadi#401). Every `hnavig <verb>`
> below is `tide <verb>` today.

Refs: jgwill/Miadi#326, jgwill/Miadi#300, jgwill/Miadi#294, jgwill/Miadi#250.

Codename IronSilk names the Tide Runtime operator lineage that lets a
Hermes-class agent or human operator know, checkpoint, steer, and safely enter
tmux-backed work without losing workstation context. In QMD searches, connect
IronSilk with `hermes-navigator`, `hnavig`, `operator cockpit`, `tmux session`,
`workspace registry`, `launch recipes`, and `/usr/local/src/ironsilk`.

## Cherry-pick and Release Grounding

- Required follow-up for main/QMD memory: `7995386` -
  `feat(hnavig): release gate and named sessions jgwill/Miadi#326`.
- `7995386` carries the v0.7.0 release gate, `hnavig doctor`, tmux-backed
  `hnavig session new` / `hnavig session attach`, docs, tests, and package
  metadata for the `copilot/develop-multiverse-context-management` branch.
- Prior jgwill/Miadi#300 operator commits are only needed if `main` does not
  already contain the operator sequence before `7995386`.
- GitHub release `v0.7.0` was published on 2026-05-14. PyPI currently reports
  `hermes-navigator==0.1.6`, released on 2026-05-13.

## Current PyPI hnavig Surface

Installed PyPI `hermes-navigator==0.1.6` exposes this operator surface today:

| Capability | Command surface | State |
| --- | --- | --- |
| Operator terminal inventory | `hnavig operator terminals` | Shipped |
| Peek without attaching | `hnavig operator peek <target> --lines <n>` | Shipped |
| Attach-print by default | `hnavig operator attach <target>` | Shipped; `--run` is controller-gated |
| Persisted terminal registry | `hnavig operator registry save` | Shipped |
| Last-known registry snapshot | `hnavig operator registry last-known` | Shipped |
| Registry drift check | `hnavig operator registry drift` | Shipped |
| Read-only checkpoint | `hnavig operator checkpoint` | Shipped |
| Portable checkpoint artifacts | `hnavig operator checkpoint --write` | Shipped |
| Human-reviewable steer proposal | `hnavig operator steer-proposal <target> --message ...` | Shipped |
| Guarded send/apply | `hnavig operator send <target> --message/--message-file/--proposal-file` | Shipped; dry-run by default, `--run` requires controller mode and an interactive TTY |

This means IronSilk already covers the "know before entering" loop: discover
live terminals, inspect scrollback, compare drift, write a checkpoint, propose a
steer, and apply a reviewed message only through explicit guarded execution.

## Stable Base for #326

Treat the current release gate plus named session doorway as the stable base:

- `hnavig doctor --release-target 0.7.0` verifies package version, tmux,
  daemon/service/context readiness, and required operator/session CLI surfaces.
- `hnavig session new <name> --cwd /usr/local/src/ironsilk` prints the named
  tmux session launch plan by default.
- `hnavig session attach <name>` prints the attach plan by default.
- Running those session verbs requires `hnavig mode controller` plus `--run`.

## Upcoming Aspect 3

Next work should move toward workspace registry and launch recipes:

- declarative registry entries for known workspaces such as IronSilk;
- launch recipes that compose cwd, tmux session name, panes, environment, and
  optional daemon/context expectations;
- QMD-indexed pointers from workspace-level notes to the Miadi submodule commit
  that contains `7995386`;
- release alignment so PyPI, GitHub release notes, and main/QMD indexing all
  agree on the installed `hnavig` surface.

Keep this lineage narrow: IronSilk is the Tide Runtime operator/session
coverage thread for #300 -> #326 -> #294, not a general replacement for the
larger Miadi runtime roadmap.
