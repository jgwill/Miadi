#!/usr/bin/env python3
"""Tell one person one thing, from the factory, by email.

  tell_mail.py --to someone@example.org --subject "one line" --body note.txt [--dry-run]

A reception uses it to tell the person who prepared it that it has acted
(jgwill/Miadi#1024). It is not a reply to anyone: it starts no thread and
quotes no message.

It writes only to the factory's own addresses and to the addresses listed in
MIADI_FACTORY_MAIL_TELL (comma-separated, in the environment of the service
that calls it). Any other recipient is refused. Writing to other people is
reply_mail.py's, on a person's word or under the gate of jgwill/Miadi#1015.

The credential is read from MIADI_SMTP_URL in the env file and never printed.
"""
import argparse, os, re, smtplib, sys
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr
from urllib.parse import unquote, urlparse

MAX_BODY = 4000


def env_value(text, name):
    match = re.search(rf'^(?:export )?{name}="?([^"\n]+)"?', text, re.M)
    if not match:
        raise SystemExit(f"{name} is not set")
    return match.group(1)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))))
    ap.add_argument("--to", required=True)
    ap.add_argument("--subject", required=True)
    ap.add_argument("--body", required=True, help="a UTF-8 text file")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    text = open(args.env, encoding="utf-8").read()
    url = urlparse(env_value(text, "MIADI_SMTP_URL"))
    mail_from = env_value(text, "MIADI_MAIL_FROM")
    user, password = unquote(url.username), unquote(url.password)

    to = parseaddr(args.to)[1].strip().lower()
    own = {user.lower(), parseaddr(mail_from)[1].lower()}
    told = {a.strip().lower() for a in os.environ.get("MIADI_FACTORY_MAIL_TELL", "").split(",") if a.strip()}
    if not to or to not in own | told:
        raise SystemExit("refused: this recipient is not the factory and is not listed in MIADI_FACTORY_MAIL_TELL")

    msg = EmailMessage()
    msg["From"] = mail_from
    msg["To"] = to
    msg["Subject"] = " ".join(args.subject.split())[:200]
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain=mail_from.split("@")[-1].rstrip(">"))
    msg.set_content(open(args.body, encoding="utf-8").read()[:MAX_BODY])

    if args.dry_run:
        for key in ("From", "To", "Subject"):
            print(f"{key}: {msg[key]}")
        print()
        print(msg.get_body().get_content())
        return
    with smtplib.SMTP_SSL(url.hostname, url.port or 465) as smtp:
        smtp.login(user, password)
        refused = smtp.send_message(msg)
    print("sent", msg["Message-ID"], "to", msg["To"], "refused", refused or "none")


if __name__ == "__main__":
    sys.exit(main())
