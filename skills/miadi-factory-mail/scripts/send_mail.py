#!/usr/bin/env python3
"""Start a new thread from the factory, to one or more people.

  send_mail.py --to "a@x" [--cc "b@y, c@z"] --subject "..." --body note.txt [--dry-run]
  send_mail.py --as mino --session <tmux name> [--lang fr] --to ... --subject ... --body ...

reply_mail.py answers a message in its thread. tell_mail.py tells a listed person
one line. This starts a conversation, for instance a person's request that the
factory ask several people for their feedback. It prints the Message-ID, which
a reception (packages/receptions) uses to expect the replies.

Sending reaches people: it is done on a person's word (jgwill/Miadi#1015).
The credential is read from MIADI_SMTP_URL in the env file and never printed.

With --as <seat>, the mail goes out from that seat's alias on the factory mailbox, with the
signature kept in ../signatures/<seat>.json appended. With --session, the Message-ID names
the session that asked, so a reception on it brings the reply back there (jgwill/Miadi#1070).
Gmail keeps the alias as sender only once it is a "Send mail as" address of the mailbox.
"""
import argparse, os, re, smtplib, sys
from email.message import EmailMessage
from email.utils import formatdate, getaddresses, make_msgid
from urllib.parse import unquote, urlparse

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import signature

MAX_BODY = 60000


def env_value(text, name):
    match = re.search(rf'^(?:export )?{name}="?([^"\n]+)"?', text, re.M)
    if not match:
        raise SystemExit(f"{name} is not set")
    return match.group(1)


def addresses(value):
    found = [a.strip().lower() for _, a in getaddresses([value or ""]) if a.strip()]
    bad = [a for a in found if not re.fullmatch(r"[^@\s<>]+@[^@\s<>]+\.[^@\s<>]+", a)]
    if bad:
        raise SystemExit(f"refused: not an address: {', '.join(bad)}")
    return list(dict.fromkeys(found))


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))))
    ap.add_argument("--to", required=True)
    ap.add_argument("--cc", default="")
    ap.add_argument("--subject", required=True)
    ap.add_argument("--body", required=True, help="a UTF-8 text file")
    ap.add_argument("--as", dest="seat", help="send from this seat's alias, with its signature")
    ap.add_argument("--session", help="the tmux name of the session that asks; the Message-ID names it")
    ap.add_argument("--lang", default="en", choices=["en", "fr"], help="the signature's language")
    ap.add_argument("--no-signature", action="store_true")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    to, cc = addresses(args.to), addresses(args.cc)
    if not to:
        raise SystemExit("refused: no recipient in --to")
    cc = [a for a in cc if a not in to]
    body = open(args.body, encoding="utf-8").read()
    if len(body) > MAX_BODY:
        raise SystemExit(f"refused: the body has {len(body)} characters, more than {MAX_BODY}")

    text = open(args.env, encoding="utf-8").read()
    url = urlparse(env_value(text, "MIADI_SMTP_URL"))
    mail_from = env_value(text, "MIADI_MAIL_FROM")
    signature.check_session(args.session)
    if args.seat:
        sig = signature.load(args.seat)
        mail_from = signature.sender(sig)
        if not args.no_signature:
            body = body.rstrip("\n") + "\n\n" + signature.render(sig, args.lang, args.session)
    user, password = unquote(url.username), unquote(url.password)

    msg = EmailMessage()
    msg["From"] = mail_from
    msg["To"] = ", ".join(to)
    if cc:
        msg["Cc"] = ", ".join(cc)
    msg["Subject"] = " ".join(args.subject.split())[:200]
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = signature.message_id(mail_from, args.session)
    msg.set_content(body)

    if args.dry_run:
        for key in ("From", "To", "Cc", "Subject", "Message-ID"):
            print(f"{key}: {msg[key]}")
        print(f"Body: {len(body)} characters, {len(body.split())} words")
        return
    with smtplib.SMTP_SSL(url.hostname, url.port or 465) as smtp:
        smtp.login(user, password)
        refused = smtp.send_message(msg)
    print("sent", msg["Message-ID"], "to", msg["To"], "cc", msg["Cc"] or "-", "refused", refused or "none")


if __name__ == "__main__":
    sys.exit(main())
