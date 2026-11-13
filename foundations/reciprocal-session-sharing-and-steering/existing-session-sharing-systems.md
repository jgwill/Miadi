# Existing systems for sharing and steering live terminal, editor and agent sessions

Date 2026-11-12. Method: deep-research-foundations lane (Opus class, dispatched by the Mia seat in tmux session t7-iggy-handle-for-miadi-factory-261112). Verification: 43 sources, 42 opened and read (docs pages, READMEs, source code), 1 read only as a search snippet and marked verified: false.

Local observer and controller modes through tmux grouped sessions are in LP2 (pattern 6). Upterm as Tide's reverse-SSH collaboration path is named in LP1. Neither is repeated here.

## Canonical concepts

- **Host / owner** and **guest / participant**: the account whose machine runs the session, and those admitted.
- **Relay**: a server connecting host and guest when no direct path exists (ES08, ES12).
- **Relay-terminated encryption**: TLS to the relay, which handles plaintext. **End-to-end encryption**: the relay forwards ciphertext it cannot decrypt.
- **Bearer link**: a URL or token whose possession grants access (sshx, tty-share, tmate). **Identity-bound invitation**: access requires a signed-in account the host can see (Live Share, Warp, Zed).
- **Read-only / view** and **write / edit** levels. **Promotion**: a guest requests a higher level and the host approves.
- **Remove one participant** versus **stop the share for everyone**.
- **Live share** versus **snapshot share**: a stream versus the state when the link is opened.
- **Follow-up / steer / queued message**: input sent to an agent that is already running.
- **Run-as identity**: the credentials an action executes under, which can differ from the person who sent it.
- **Exclusion rules**: patterns that keep files from guests (Live Share `excludeFiles`).
- **Device credential**: a per-device key under one account, revocable alone (Claude Trusted Devices, Happy machine keys).

## Comparison

| system | levels offered | relay can read content | revocation | per-person attribution | audit log | source |
|---|---|---|---|---|---|---|
| tmate | read-write token, `ro-` read-only token | yes, tmate-ssh-server rebuilds panes. Public servers shut down July 2025 | end the session. Per-guest removal not found | no, token holders | not found | ES01, ES02 |
| upterm | full, `--read-only` (watch and download) | not stated in README | stop session. Flags change only on restart. Per-guest kick not found | keys or `provider:username`. Join and leave shown to host | session records kept 7 days. No per-guest trail | ES03, ES40 |
| sshx | write link, read-only link with `--enable-readers` | no, AES with key in URL fragment | not found | no, link holders | not found | ES04, ES05, ES06, ES39 |
| tty-share | read-write, `--readonly` | yes, proxy terminates TLS. End-to-end is on the TODO list | not described | no, secret URL | not found | ES07 |
| VS Code Live Share | read-write, read-only session, read-only or read/write terminals, anonymous read-only guests | no, SSH end-to-end over the relay | remove participant, guest approval, link valid for one session | yes, signed token from Microsoft, Entra or GitHub sign-in | not found | ES08 |
| Zed | channel guests read-only, write granted for one call | yes, proxied through Zed servers. Encryption not stated | unshare disconnects all | sign-in required | not found. Server keeps file paths, LSP and git status | ES09, ES10 |
| JetBrains Code With Me | Read-only, Edit files, Full access, Custom, per guest | no for project data (TLS 1.3 end-to-end). IP, project name and username visible | Remove Guest. Ending the session disables the link | security code checked by host | local log per participant, with keystrokes and commands | ES11, ES12, ES13 |
| GitHub Codespaces | Live Share inside the codespace. Ports private, organization or public | as Live Share | stop icon, or closing the codespace | GitHub account | organization audit log: who, what, when | ES14, ES15, ES16 |
| Warp | view, edit (commands and agent queries) | yes, scrollback and output uploaded. End-to-end not stated | stop share ends access for all. Link expires after one week | sign-in required. Per-action attribution not described | not described | ES17, ES18, ES19 |
| Jupyter RTC and JupyterHub shares | RTC full access with no roles. Hub shares scoped to one server | yes, the server holds the documents | Hub: owner revokes all, recipient can leave, codes expire in 1 day | RTC anonymous names. Hub shares per user or group | `created_at`, `exchange_count`. No log | ES20, ES21 |
| Claude Code Remote Control | same account steers from web and mobile | yes, transcript stored on Anthropic servers while connected | disconnect, remove trusted device, admin signs member out everywhere | one account, credential per device | transcript kept under data-usage policy | ES22 |
| Claude Code cloud session sharing | Private, Team or Public snapshot view | yes, Anthropic VM | set Private, delete session | display name shown | not found | ES23 |
| Claude Code channels | allowlisted senders push messages and may approve tool use | chat platform carries messages | allowlist, `--channels` per session, admin `channelsEnabled` | sender ID allowlist | not found | ES24 |
| OpenAI Codex cloud | owner tasks. Enterprise shares environments. Task links not found | yes, cloud | not found | account | page links to compliance audit events, not read | ES25, ES26, ES41 |
| Devin | organization members can message sessions. Local Hands makes the session owner-only | yes, cloud VM | `--public` opt-out. Pairing code single use, 10 minutes | pairing code issued to owner | not found | ES27 |
| Cursor cloud agents | team view read-only. Team follow-ups by admin setting | yes, cloud VM | admin setting: Disabled, Service accounts only, All | follow-ups run with creator's tokens | not found | ES28, ES29 |
| OpenHands | conversations private. Automation runs read-only for the organization | yes, cloud | not found | run-as creator or service account | event read API for shared conversations | ES30, ES31, ES32 |
| Happy | owner and invited colleague both steer | no, relay stores encrypted blobs | remove machine. It keeps 14 days of session keys | per-device keys | not found | ES33, ES34 |
| VibeTunnel | browser terminal. No read-only mode | depends on tunnel. Not stated for ngrok or Cloudflare | change auth mode | OS, SSH key or env auth | asciinema recording of every session, log file | ES35 |
| Claude-Code-Remote | commands by email, Telegram or LINE into tmux or PTY | chat or mail provider | session token times out after 24 hours | sender allowlist and token | not described | ES36 |
| CCBot | Telegram text sent to tmux as keystrokes | Telegram | not described | `ALLOWED_USERS` IDs | not described | ES37 |
| claude-squad | local tmux sessions only, no sharing | n/a | n/a | n/a | n/a | ES38 |

## Findings

**TS1.** Relay trust splits into two groups. Live Share, Code With Me, sshx and Happy carry content end-to-end, so their relays forward ciphertext (ES08, ES12, ES05, ES34). tmate, tty-share, Zed, Warp and every hosted agent product in this survey (Claude, Cursor, Devin, Codex, OpenHands) let the operator's servers handle plaintext (ES02, ES07, ES10, ES17, ES22). End-to-end systems still expose metadata: JetBrains receives IP addresses, project name and username unencrypted (ES12).

**TS2.** A relay can enforce an access level without reading content. sshx keeps the decryption key in the URL fragment and gives the server only a verifier derived with Argon2 from a separate write password, so the read-only and writable links differ by one secret the server can check but cannot use to decrypt (ES05, ES39). This is read from the client source. The server-side check and any audit were not read.

**TS3.** Revocation granularity varies. Live Share and Code With Me remove one guest during a session (ES08, ES11). Warp, Zed, tmate and upterm stop the share for everyone, and upterm changes access flags only by restarting (ES17, ES09, ES02, ES03). JupyterHub lets a recipient leave on their own (ES21).

**TS4.** No system withdraws content already delivered. Claude Code lets a sender take back a queued message until Claude reads it (ES23). A removed Happy machine keeps the last 14 days of session keys (ES34). Warp keeps shared data about one week with no earlier delete (ES17). The factory's rule that a read steer cannot be revoked matches the field.

**TS5.** In agent products the run-as identity can differ from the sender. Cursor team follow-ups execute with the session creator's integration tokens, which Cursor staff call intentional, and admins can restrict follow-ups to the creator or to service-account agents (ES29). OpenHands automations run as their creator or as a service account (ES31).

**TS6.** When the agent can act on the owner's machine, Devin narrows steering to the owner. Connecting a machine makes the session private so that others in the organization cannot steer a session that runs commands on that computer, and the pairing code goes only to the owner and expires in 10 minutes (ES27). Claude Remote Control admits only the owner's account (ES22).

**TS7.** No product separates steering a running task from starting new work. Warp's edit access grants agent queries, typing, commands and starting or switching conversations together (ES17). Code With Me's Custom level separates files, terminal and run actions, the finest split found, and it governs IDE capabilities, not missions (ES11).

**TS8.** Agent products admit viewers by repository access. Cursor checks each viewer's access, and Claude Team shares check it by default (ES28, ES23). Claude's cloud upload leaves out uncommitted changes to `.env` and key files (ES23). Live Share `excludeFiles` keeps matching files from guests in every navigation path (ES08).

**TS9.** Terminal and agent shares include history by default. Warp uploads the session's scrollback when sharing starts (ES17). VibeTunnel records every session in asciinema format (ES35). Claude's cloud share is a snapshot of the latest state, a lower-exposure form of reading (ES23).

**TS10.** No system found gives participants an exportable record that attributes each keystroke or steer to a person. The closest are GitHub's organization audit log at the level of codespace actions (ES16), Code With Me local logs with keystrokes and commands but no central store (ES12), upterm's seven-day session records (ES03) and JupyterHub share counters (ES21).

**TS11.** Hosted relays can end. tmate's public servers shut down in July 2025 (ES01). sshx does not support self-hosting (ES04). Code With Me is no longer bundled with IntelliJ IDEA (ES13). upterm, tty-share, Happy and Code With Me offer self-hosted relays (ES03, ES07, ES34, ES12).

**TS12.** Identity ranges from holding a link to a device-bound credential. sshx, tty-share and tmate admit whoever holds the URL or token (ES04, ES07, ES02). Claude Trusted Devices enrolls a credential per device, and removing a device revokes it immediately (ES22). upterm reads keys from GitHub when the session starts and sees a revoked key only after a restart (ES03).

**TS13.** A steer can carry more power than a course correction. Anyone who can reply through a Claude channel can approve or deny tool use in the session (ES24). Tmux bridges type a sender's text into the pane after an allowlist and token check (ES36, ES37).

## What it means for Tide Share

**Q2 transport trust.** Both designs are implemented and in use. The factory relay as it runs today belongs to the relay-readable group (TS1). TS2 shows a relay can gate L2 without reading steers, provided scope checks run on the owner's host. Who acted, on which session, and when stays visible to the relay in either design (ES12). In every design the agent's model provider reads a steer once it reaches the agent's context (inference).

**Q3 what is offered.** Scrollback (ES17) and file trees with exclusions (ES08) are offered by default elsewhere. No product offers unsent typed lines as a separate item. In pane-mirroring tools (tmate, sshx, upterm) a viewer receives the pane, so a line typed before Enter is visible (inference from ES02, ES05). Claude's queued message, retractable until read, is the nearest thing to a draft state (ES23).

**Q4 two owners.** Every product names one owner, the creator (ES27, ES29, ES14). JupyterHub lets either side end a share (ES21). No handling of two owners of one session was found.

**Q5 agent accounts.** Two patterns exist. Service accounts as run-as identities (ES29, ES31), and one account with a credential per device (ES22, ES34). Devin refuses machine access to sessions that have no person to approve it (ES27).

**Q6 audit retention.** Values in use are about one week (Warp), seven days (upterm) and 14 days of keys (Happy). Code With Me keeps logs only on each participant's machine (ES12). GitHub's is the only organization-level audit log found (ES16).

**Q7 third-party material.** Viewer admission by repository access (TS8), exclusion globs (ES08) and credential-file filtering (ES23) are the three mechanisms found.

**L1 read.** Live or snapshot is a choice the field makes (ES23, ES17). Anonymous read-only exists only in Live Share and needs host approval by default (ES08).

**L2 steer.** No scope-limited steer exists in the field (TS7). Answering a permission prompt is a distinct power and should be named apart from L2 (TS13).

**L3 instruct.** Devin and Claude keep new work on the owner's machine with the owner (TS6). An L3 for others would go beyond every product read.

**L4 contribute.** Code With Me's Edit files level, which edits without terminal or run access, is an existing form of contributing without executing (ES11).

## Questions for Guillaume's session

**QTS1.** Does the Q2 trust statement list the agent's model provider as a reader of every L2 and L3 message? Encryption to the owner's host does not change what the provider receives.

**QTS2.** Does the factory need to read a steer to check its scope, or can the owner's host do the check? If the host checks, an sshx-style relay that holds only hashes and ciphertext becomes possible (TS2).

**QTS3.** Does an L1 participant see scrollback from before they were admitted, or only output from admission onward? Warp and tmate share prior output, and that decides what a late participant learns (TS9).

**QTS4.** Must the owner be able to remove one participant while others stay, or is stopping the offer for everyone enough? Per-person removal needs per-person connections or keys, which link-based systems do not have (TS3).

**QTS5.** When a participant's steer leads the agent to commit or call a service, whose credentials does it run under, and what does the commit name? Cursor's follow-ups act as the creator (TS5).

**QTS6.** Is L2 or L3 by anyone other than the owner off by default while the agent can run commands on the owner's machine, as Devin does? This sets the starting state of every offer (TS6).

**QTS7.** Can a participant withdraw their own steer before the agent reads it, and leave an offer on their own? Both exist elsewhere (ES23, ES21), and both need a delivery state the participant can see.

**QTS8.** Is permission-prompt approval part of L2, a separate level, or never offered? It lets a participant authorize tool use on the owner's machine (TS13).

## Cautions

- Every claim comes from vendor or project documentation, READMEs or source code read on 2026-11-12. No independent security audit was read for any system.
- Encryption for sshx and Happy is described from docs and a source reading, not from a check of the cryptography.
- "Not found" means not in the pages read. A product may do more than its docs say.
- tmate relay readability is inferred from the server source, which rebuilds panes, not from a statement.
- upterm relay readability is unresolved. Neither its README nor its author's article states it (ES03, ES40).
- The Cursor run-as behaviour comes from a staff reply on Cursor's forum citing their docs, not from the docs page itself.
- The OpenAI Codex cloud help article returned HTTP 403 and is cited only as a search snippet (ES41).
- Products in this field change monthly.

## Sources

| id | title | URL | verified | via |
|---|---|---|---|---|
| LP1 | Field: AI-Native Terminal Multiplexing | /a/src/Miadi-18/foundations/ai-native-terminal-multiplexer-integration-layer/field.md | true | full text |
| LP2 | Terminal Multiplexing and Session Persistence | /a/src/Miadi-18/foundations/terminal-workspace-orchestration/terminal-multiplexing-and-session-persistence.md | true | full text |
| ES01 | tmate README | https://github.com/tmate-io/tmate | true | README |
| ES02 | tmate-ssh-server source | https://github.com/tmate-io/tmate-ssh-server | true | source code |
| ES03 | upterm README | https://github.com/owenthereal/upterm | true | README |
| ES04 | sshx README | https://github.com/ekzhang/sshx | true | README |
| ES05 | sshx controller.rs | https://github.com/ekzhang/sshx/blob/main/crates/sshx/src/controller.rs | true | source code |
| ES06 | sshx.io | https://sshx.io/ | true | docs page |
| ES07 | tty-share README | https://github.com/elisescu/tty-share | true | README |
| ES08 | Live Share security | https://learn.microsoft.com/en-us/visualstudio/liveshare/reference/security | true | full text |
| ES09 | Zed channels | https://zed.dev/docs/collaboration/channels | true | docs page |
| ES10 | Zed FAQ | https://zed.dev/faq | true | docs page |
| ES11 | Code With Me, Rider 2025.3 | https://www.jetbrains.com/help/rider/2025.3/Code_with_me.html | true | docs page |
| ES12 | Code With Me security FAQ | https://www.jetbrains.com/help/go/2025.3/faq-about-code-with-me-security.html | true | docs page |
| ES13 | Code With Me, IntelliJ IDEA | https://www.jetbrains.com/help/idea/code-with-me.html | true | docs page |
| ES14 | Working collaboratively in a codespace | https://docs.github.com/en/codespaces/developing-in-a-codespace/working-collaboratively-in-a-codespace | true | docs page |
| ES15 | Forwarding ports in your codespace | https://docs.github.com/en/codespaces/developing-in-a-codespace/forwarding-ports-in-your-codespace | true | docs page |
| ES16 | Codespaces organization audit logs | https://docs.github.com/en/codespaces/managing-codespaces-for-your-organization/reviewing-your-organizations-audit-logs-for-github-codespaces | true | docs page |
| ES17 | Warp session sharing | https://docs.warp.dev/agent-platform/local-agents/session-sharing/ | true | docs page |
| ES18 | Warp agent session sharing | https://docs.warp.dev/agent-platform/cloud-agents/agent-session-sharing | true | docs page |
| ES19 | Warp security overview | https://docs.warp.dev/enterprise/security-and-compliance/security-overview | true | docs page |
| ES20 | Jupyter real-time collaboration | https://jupyterlab-realtime-collaboration.readthedocs.io/en/latest/ | true | docs page |
| ES21 | JupyterHub sharing | https://jupyterhub.readthedocs.io/en/stable/reference/sharing.html | true | docs page |
| ES22 | Claude Code Remote Control | https://code.claude.com/docs/en/remote-control | true | full text |
| ES23 | Claude Code cloud sessions | https://code.claude.com/docs/en/claude-code-on-the-web | true | full text |
| ES24 | Claude Code channels | https://code.claude.com/docs/en/channels | true | full text |
| ES25 | Codex cloud | https://learn.chatgpt.com/docs/cloud | true | docs page |
| ES26 | Codex feature request, shared task links | https://community.openai.com/t/new-feture-request-in-codex/1380974 | true | forum thread |
| ES27 | Devin Local Hands | https://docs.devin.ai/work-with-devin/local-hands | true | docs page |
| ES28 | Cursor Cloud Agents | https://cursor.com/docs/cloud-agents | true | docs page |
| ES29 | Cursor forum, team follow-ups | https://forum.cursor.com/t/cursor-cloud-agent-sessions-are-shared-across-users-act-on-behalf/158866 | true | forum thread |
| ES30 | OpenHands organizations | https://docs.openhands.dev/openhands/usage/cloud/organizations/overview | true | docs page |
| ES31 | OpenHands automations | https://docs.openhands.dev/enterprise/automations | true | docs page |
| ES32 | OpenHands shared conversations API | https://docs.openhands.dev/openhands/usage/cloud/api-reference/sharing/batch-get-shared-conversations | true | docs page |
| ES33 | Happy README | https://github.com/slopus/happy | true | README |
| ES34 | Happy security | https://happy.engineering/docs/security | true | docs page |
| ES35 | VibeTunnel README | https://github.com/amantus-ai/vibetunnel | true | README |
| ES36 | Claude-Code-Remote README | https://github.com/JessyTsui/Claude-Code-Remote | true | README |
| ES37 | CCBot README | https://github.com/six-ddc/ccbot | true | README |
| ES38 | claude-squad README | https://github.com/smtg-ai/claude-squad | true | README |
| ES39 | sshx main.rs | https://github.com/ekzhang/sshx/blob/main/crates/sshx/src/main.rs | true | source code |
| ES40 | upterm architecture article | https://dev.to/owenthereal/upterm-secure-terminal-sharing-1cmb | true | full text |
| ES41 | Using Codex cloud, OpenAI Help Center | https://help.openai.com/en/articles/20001545-using-codex-cloud | false | search snippet (HTTP 403) |
