# Input prompt: the factory answers its email

Guillaume, 2026-11-13 ~14:45 EST, in the Mia seat `f1-t6-mailing-and-prep-atelier-jerry-2611131123` (jgwill/Miadi), verbatim:

> Also, we talked about before of building up the capability for the factory to actually get his email. So I see that you just receive the email, or I don't know. I think he just sent it. I saw him approving the sending, so it might take a few seconds before it arrives. So I'm not sure if we are on the right time zone here, but anyway, I was about to say that, it's going to be important that we create reusable skills and capability inside of the factory so that she would be capable of actually getting email, responding to a user such as Jerry. And obviously I would add a permission that we had to a user so that he or she could communicate with the factory, such as what you did, and there would be a reply, except if there's an evaluation from Jev that the request is dangerous or something. That would be a good implementation filter for practices of episode 564, isn't it? Keep replying to Jerry, whatever he asked.

## Context the seat holds

- The factory mailbox is miadi@jgwill.com (alias miadi@sanctuaireagentique.com). The SMTP app password in `.env` (`MIADI_SMTP_URL`) that `lib/mail.ts` sends member mail with also opens IMAP.
- Written today, uncommitted, in `skills/miadi-factory-mail/`: `read_mail.py` (digest, full text, attachments, read-only) and `watch_mail.py` (one line per arriving message, for a Monitor). A Monitor in this seat watches the mailbox now.
- Today the seat replied twice to Gérico (Jerry, gerico@jgwill.com) from the factory, threaded, with Guillaume and Stsee in copy, signed "Mia, pour la Miadi Factory".
- Permissions live in `PERMISSION_CATALOG`, `lib/community/permissions.ts` (ids such as `tide_annotate`, `ask_memory`, `feedback_ship`), granted per person in `/admin`.
- Jev is the factory's decision engine. Episode 564 (miadi-chronicle://564, "Jev decides with the factory") studies it. Its read gate (`claude/miadi-witness/scripts/read-gate.mjs` in jgwill/miadi-orchestration-kit, `jev-read-gate` skill) sends a state and questions to Jev and acts on scores against bars.
- The Tide Share specification request (Section 5) makes email "the second front door": an emailed instruction counts only from an authenticated participant naming a session offered to them, and anything ambiguous is refused and reported.
- Service events (`review.created`) are facts, not commands, in the hooks-gateway ledger at `/srv/miadi/events`.
- Commits in jgwill/Miadi need an issue. No issue exists for factory mail.
