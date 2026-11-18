#!/usr/bin/env python3
"""Reply from the factory to one message, in its thread.

  reply_mail.py --uid 60 --body reply.txt [--cc "a@x, b@y"] [--attach file.md ...] [--dry-run]
  reply_mail.py --uid 60 --subject "Another matter" --body message.txt   a thread of its own

The reply goes to the message's sender, from MIADI_MAIL_FROM, with In-Reply-To
and References set so it lands in the same thread. --subject starts a thread of its
own instead, to the same sender: no In-Reply-To, no References, that subject. It is
for one matter per thread, so a reader's agent handles each apart; the gate below
is the same. --dry-run prints the
headers and the body and sends nothing. The credential is read from
MIADI_SMTP_URL in the env file and never printed.

Sending reaches a person. A seat sends only on a person's word, or under the
gate that the issue jgwill/Miadi#1015 specifies.

The first part of that gate is here: the reply is refused, dry run included,
when the original's sender is not authenticated (sender_auth.py reads what Gmail
verified on arrival) or when its Reply-To names another address than its From.
A forged message would otherwise turn the factory's answer to its author.
"""
import argparse, email, imaplib, importlib.util, os, re, smtplib, sys
from email.header import decode_header, make_header
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr
from urllib.parse import unquote, urlparse

BOX = '"[Gmail]/All Mail"'

# python -I leaves this folder out of sys.path: the sender check is loaded by its path.
_spec = importlib.util.spec_from_file_location("sender_auth", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sender_auth.py"))
sender_auth = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sender_auth)


def env_value(text, name):
    match = re.search(rf'^(?:export )?{name}="?([^"\n]+)"?', text, re.M)
    if not match:
        raise SystemExit(f"{name} is not set")
    return match.group(1)


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))))
    ap.add_argument("--uid", required=True, help="the UID watch_mail.py printed")
    ap.add_argument("--body", required=True, help="a UTF-8 text file holding the reply")
    ap.add_argument("--cc", default="")
    ap.add_argument("--attach", nargs="*", default=[])
    ap.add_argument("--subject", default="", help="a thread of its own, with this subject, to the same sender")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    text = open(args.env, encoding="utf-8").read()
    url = urlparse(env_value(text, "MIADI_SMTP_URL"))
    mail_from = env_value(text, "MIADI_MAIL_FROM")
    user, password = unquote(url.username), unquote(url.password)

    imap = imaplib.IMAP4_SSL("imap.gmail.com", 993)
    imap.login(user, password)
    imap.select(BOX, readonly=True)
    found = imap.uid("fetch", args.uid, "(BODY.PEEK[HEADER])")[1]
    imap.logout()
    head = next((part for part in found if isinstance(part, tuple)), None)
    if not head:
        raise SystemExit(f"no message with UID {args.uid}")
    original = email.message_from_bytes(head[1])
    verdict = sender_auth.check(original)
    if not verdict["authenticated"] or verdict.get("reply_to"):
        raise SystemExit(f"refused: the sender of UID {args.uid} is {sender_auth.line(verdict)}. "
                         "The factory answers an authenticated sender at the address it wrote from (jgwill/Miadi#1015).")

    subject = str(make_header(decode_header(original.get("Subject") or "")))
    msg = EmailMessage()
    msg["From"] = mail_from
    msg["To"] = parseaddr(original.get("Reply-To") or original.get("From"))[1]
    if args.cc:
        msg["Cc"] = args.cc
    if args.subject.strip():
        msg["Subject"] = args.subject.strip()
    else:
        msg["Subject"] = subject if subject.lower().startswith("re:") else f"Re: {subject}"
    if original.get("Message-ID") and not args.subject.strip():
        # A long thread folds References over several lines; a header set here holds one line.
        message_id = " ".join(str(original.get("Message-ID")).split())
        references = " ".join(str(original.get("References") or "").split())
        msg["In-Reply-To"] = message_id
        msg["References"] = f"{references} {message_id}".strip()
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain=mail_from.split("@")[-1].rstrip(">"))
    msg.set_content(open(args.body, encoding="utf-8").read())
    for path in args.attach:
        msg.add_attachment(open(path, "rb").read(), maintype="text", subtype="markdown" if path.endswith(".md") else "plain", filename=os.path.basename(path))

    if args.dry_run:
        for key in ("From", "To", "Cc", "Subject", "In-Reply-To"):
            print(f"{key}: {msg[key]}")
        print(f"Sender check: {sender_auth.line(verdict)}")
        print()
        print(msg.get_body().get_content())
        return
    with smtplib.SMTP_SSL(url.hostname, url.port or 465) as smtp:
        smtp.login(user, password)
        refused = smtp.send_message(msg)
    print("sent", msg["Message-ID"], "to", msg["To"], "cc", msg["Cc"] or "-", "subject", msg["Subject"], "refused", refused or "none")


if __name__ == "__main__":
    sys.exit(main())
