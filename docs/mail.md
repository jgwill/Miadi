# Outbound mail

Miadi sends invitation codes, when someone mints one with "Send the code by
email" (a circle's invitation form, or the admin's "Bring a person in"). Ref:
jgwill/Miadi#318, jgwill/medicine-wheel#145.

An admin also sends one person one email through `POST /api/identity/people/[id]/mail`,
exactly as read, to the address on the person's record. Two things use it, and
neither sends before the admin presses Send:

- "Explain permissions by email…" in the admin's people table. `GET
  /api/identity/people/[id]/permissions` writes the draft from `PERMISSION_CATALOG`
  (`lib/community/permissions.ts`), naming what works today and what was given and
  does nothing yet. The admin may change it.
- The connector's consent request (`request_participant_consent`). Its approval
  page shows the email with the person's link and a Send button.

## How it works

- `lib/mail.ts` sends over SMTP with nodemailer. The relay is one URL, so
  switching provider changes configuration, not code.
- `lib/invitation-mail.ts` writes the invitation: who invites, the circle, the
  code, the link `MIADI_URL_BASE/register?code=XXXX`, and when it closes.
- `POST /api/circles/[id]/invite` with `send_to` mints the code, sends it, and
  answers `delivery: { sent, to, reason? }`. A failed mail never unmakes the
  code. The UI then shows the QR code and the link so the person still gets in.
- The result is recorded on the `invitation.created` audit entry
  (`emailed_to`, `sent`, `reason`).
- A code lives 96 hours unless the minter sets another lifetime
  (`DEFAULT_INVITATION_TTL_HOURS` in `@medicine-wheel/community-identity`).
- Registration stays `invite_only` (`/srv/miadi/identity/config.json`), so
  nobody registers without a code.

## Configuration (`.env` at the repo root, gitignored)

| key | value | state |
|---|---|---|
| `MIADI_URL_BASE` | the host's public URL, the base of every link that leaves it | `https://miadi.sanctuaireagentique.com` since 2026-09-24 (was the ngrok front); same name and value in `/etc/miadi/miadi.env` and `bash_env_common` |
| `MIADI_SMTP_URL` | the relay, with its credential | set 2026-09-24: `miadi@jgwill.com` app password on `smtp.gmail.com:465` |
| `MIADI_MAIL_FROM` | `Miadi <miadi@sanctuaireagentique.com>` | set 2026-09-24 |

`MIADI_SMTP_URL` forms:

```
Google Workspace  smtps://<user>%40<domain>:<app-password>@smtp.gmail.com:465
Cloudflare        smtps://api_token:<token>@smtp.mx.cloudflare.net:465
```

After changing `.env`, restart: `scripts/ops/miadi-quick-restart.sh`.

## Provider choice (open)

| | Google Workspace SMTP | Cloudflare Email Service |
|---|---|---|
| cost | $0 on an existing Workspace user | Workers Paid, $5/month minimum, includes 3,000 emails/month, then $0.35 per 1,000 |
| volume | 2,000 messages/day per user | 3,000/month, daily quota grows with reputation |
| from | `@jgwill.com` now, `@sanctuaireagentique.com` once it is a Workspace alias domain (no extra cost) | `@sanctuaireagentique.com` (must be on Cloudflare DNS) |
| needs | 2-Step Verification and an app password on the sending user | Workers Paid, the domain onboarded under Email Sending, a token with "Email Sending: Edit" |
| status | stable | public beta since 2026-04-16 |

The same $5 also moves Workers to the paid limits: Durable Objects, Workers
Logpush, and Workers Logs at 20 million events/month with 7-day retention
(free: 200,000/day, 3 days).

## DNS state (measured 2026-09-23, updated 2026-09-24)

- `sanctuaireagentique.com`: Cloudflare DNS, account `Mia@jgwill.com`, added to
  Google Workspace. MX, SPF and DKIM (`google`) point at Google,
  DMARC `p=none` (2026-09-24). Cloudflare Email Routing unconfigured.
- `jgwill.com`: DNS at directnic, mail on Google Workspace. SPF
  `v=spf1 include:_spf.google.com ~all` (2026-09-24). No Google DKIM key and no
  DMARC for jgwill.com itself; Miadi's mail does not need them, since it is
  signed as sanctuaireagentique.com.

## Setup log

Record each step taken here, with the date.

- 2026-09-24: code shipped. `MIADI_PUBLIC_URL` set. No relay configured.
- 2026-09-24: `sanctuaireagentique.com` added to Google Workspace (Guillaume).
  Cloudflare DNS records added through the API, both confirmed on
  `hazel.ns.cloudflare.com` and 1.1.1.1:
  - `MX 1 smtp.google.com` (record `ef13e91886569a8d65194e45564565d3`)
  - `TXT "v=spf1 include:_spf.google.com ~all"` (record `81d494cca8a14740ddb3fa7c5971450d`)
- 2026-09-24: Gmail activated for the domain; Workspace shows MX and SPF
  Complete. `TXT _dmarc "v=DMARC1; p=none"` added (record
  `45c604005a0408540287ccfaf75af558`), monitor-only.
- 2026-09-24: Google generated the DKIM key right away (despite its 24-72 h
  notice). `TXT google._domainkey` added (2048-bit, two strings 255+155,
  record `2104bd02f41b51308db869b41ff59822`); exact match on
  `hazel.ns.cloudflare.com`, 1.1.1.1 and 8.8.8.8. Next: "Start authentication"
  in Workspace, then an app password and `MIADI_SMTP_URL` / `MIADI_MAIL_FROM`.
- 2026-09-24: one sender for every kind of platform mail, not one per purpose:
  `miadi@sanctuaireagentique.com`, display name `Miadi`, a reply-able mailbox.
  Workspace user `miadi@jgwill.com` created for it (it takes a Workspace
  license); the sanctuaireagentique address is its alias.
- 2026-09-24: `MIADI_SMTP_URL` and `MIADI_MAIL_FROM` set in `.env`; SMTP login
  to `smtp.gmail.com:465` verified; 3335 restarted. First real invitation
  reached ava@jgwill.com's inbox, but Gmail rewrote the sender to
  `miadi@jgwill.com` (`X-Google-Original-From` kept the alias): the alias is
  not yet a "Send mail as" address in miadi's Gmail. SPF softfail and DKIM by
  `gappssmtp.com` follow from that rewrite, since jgwill.com's SPF and DKIM do
  not cover Google.
- 2026-09-24: alias added as "Send mail as" in miadi's Gmail; DKIM
  "Start authentication" clicked. Second invitation to ava@jgwill.com: inbox,
  `From: Miadi <miadi@sanctuaireagentique.com>`, `dkim=pass
  header.i=@sanctuaireagentique.com s=google`, `dmarc=pass`. SPF still
  softfails because Gmail keeps the envelope sender `miadi@jgwill.com` and
  jgwill.com's SPF (directnic) lists only `transmail.net`; DMARC passes on
  DKIM alone. Adding `include:_spf.google.com` to jgwill.com's SPF would clear
  it for every jgwill.com user too. **Invitation mail works.**
- 2026-09-24: Miadi gets its own public address. The Cloudflare Tunnel `gaia`
  (`cloudflared` on gaia, id `3c1121d7-7e35-42d7-bca0-3fce52d27134`, remotely
  managed) now routes `miadi.sanctuaireagentique.com → http://localhost:3335`;
  its DNS record, a GitHub Pages alias no site claimed, now points at the
  tunnel. The earlier experiment `chronicle.sanctuaireagentique.com → :3335`
  was removed (route and DNS record) on Guillaume's word; `swarm → :3456`
  unchanged. ngrok stays for repository webhooks. `MIADI_PUBLIC_URL` switched;
  the third test invitation carried `https://miadi.sanctuaireagentique.com/register?code=…`,
  which opens publicly, while protected routes still answer 401 without a token.
- 2026-09-24: jgwill.com SPF at directnic changed by Guillaume to
  `v=spf1 include:_spf.google.com ~all` (Zoho no longer used); the only SPF
  record, seen on all four directnic nameservers, 1.1.1.1 and 8.8.8.8. Fourth
  test invitation: `spf=pass`, `dkim=pass` (sanctuaireagentique.com),
  `dmarc=pass`, inbox. **Mail setup complete.**
- 2026-09-24: `MIADI_PUBLIC_URL` renamed to `MIADI_URL_BASE`, the name
  `/etc/miadi/miadi.env` (miadi-config) already gives this host's public URL,
  so one variable names it everywhere. gaia's `/etc/miadi/miadi.env` set to
  the same value (it held the tailnet address).
- 2026-09-24: the running server kept the ngrok address after the rename. The
  service inherits the systemd user manager's environment, which wins over
  `.env`, and that manager reads `~/.config/environment.d/50-miadi-chronicle.conf`,
  written by `inquiry-weave terminal install` from the shell's values at install
  time. Fixed by reinstalling it (`MIADI_URL_BASE=… inquiry-weave terminal
  install --force`), `systemctl --user set-environment MIADI_URL_BASE=…` for the
  live session, and a restart; a new invitation's link then read
  `https://miadi.sanctuaireagentique.com/register?code=…`. After any change of
  the public URL, check `/proc/<pid>/environ` of the :3335 process, not `.env`.
