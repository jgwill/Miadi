# @miadi/factory-runner agent notes

`README.md` ships to npm and holds behaviour and configuration. This file holds the
repository-specific provenance (`packages/AGENTS.md`, jgwill/Miadi#685).

## Relations

### One installable run path

- jgwill/Miadi#911 grounds the runner as one installed package, with no path in its code
  naming a host, user or personal workspace. It carries the shared brief format, queue
  delivery, session opening, launchers and session-start steps.
- The runner lives in the private `jgwill/Miadi` repository. The systemd unit example
  previously named `https://github.com/jgwill/Miadi/tree/main/packages/factory-runner`
  as its documentation URL.

### Provider choice and steering

- jgwill/Miadi#926 grounds the authorization guard for Codex in connector briefs.
- The connector's mission binding to the runner receipt's `session_id` and `steering`
  is documented in `packages/connector/STEERING.md`.
- Until 0.1.1, the runner typed `/remote-control <name>` into the Claude Code input box.
  On 2026-11-04 its Enter was lost, the brief line was typed after it, and Claude Code
  ran `/remote-control` with the brief as its arguments while the ledger recorded the
  brief as sent. Launching with `--remote-control <name>` came from that incident.

### Local accounts

- jgwill/Miadi#1301 grounds support for launching a session under the selected local
  account (0.1.8), through the host's `/usr/local/sbin/miadi-local-account` door.
