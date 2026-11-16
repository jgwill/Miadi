#!/usr/bin/env python3
"""Read the factory mailbox (miadi@jgwill.com, alias miadi@sanctuaireagentique.com).

Read-only: messages are fetched with BODY.PEEK, so nothing is marked read,
moved or deleted. The login comes from MIADI_SMTP_URL in the env file (the
same Google app password that sends member mail opens IMAP). The credential
is parsed in memory and never printed.

  read_mail.py                       digest of the last 2 days
  read_mail.py --days 7              digest of the last 7 days
  read_mail.py --full 53,56          full text of messages 53 and 56
  read_mail.py --save DIR --full 53  also save their attachments in DIR
  read_mail.py --uid --full 1234     a message by the UID watch_mail.py printed
  read_mail.py --uid --full 1234 --body   only its text, for a reception that copies it
"""
import argparse, datetime, email, imaplib, os, re, importlib.util
from email.header import decode_header, make_header
from urllib.parse import unquote, urlparse

BOX = '"[Gmail]/All Mail"'

# python -I leaves this folder out of sys.path: the sender check (jgwill/Miadi#1015) is loaded by its path.
_spec = importlib.util.spec_from_file_location("sender_auth", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sender_auth.py"))
sender_auth = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sender_auth)


def header(value):
    try:
        return str(make_header(decode_header(value or "")))
    except Exception:
        return value or ""


def login(env_path):
    text = open(env_path, encoding="utf-8").read()
    match = re.search(r'^(?:export )?MIADI_SMTP_URL="?([^"\n]+)"?', text, re.M)
    if not match:
        raise SystemExit(f"MIADI_SMTP_URL is not set in {env_path}")
    url = urlparse(match.group(1))
    imap = imaplib.IMAP4_SSL("imap.gmail.com", 993)
    imap.login(unquote(url.username), unquote(url.password))
    if imap.select(BOX, readonly=True)[0] != "OK":
        raise SystemExit(f"cannot open {BOX}")
    return imap


def plain_text(msg):
    parts = list(msg.walk()) if msg.is_multipart() else [msg]
    for kind in ("text/plain", "text/html"):
        for part in parts:
            if part.get_content_type() == kind and not part.get_filename():
                raw = part.get_payload(decode=True) or b""
                text = raw.decode(part.get_content_charset() or "utf-8", "replace")
                return text if kind == "text/plain" else re.sub(r"\s+", " ", re.sub(r"<[^>]+>", " ", text))
    return ""


def fetch(imap, num, by_uid=False):
    data = (imap.uid("fetch", num, "(BODY.PEEK[] X-GM-LABELS)") if by_uid else imap.fetch(num, "(BODY.PEEK[] X-GM-LABELS)"))[1][0]
    labels = re.search(r"X-GM-LABELS \((.*?)\)", data[0].decode(errors="replace"))
    return email.message_from_bytes(data[1]), labels.group(1) if labels else ""


def show(num, msg, labels, limit):
    print(f"\n--- {num} | {msg.get('Date')} | {labels}")
    print("From:", header(msg.get("From")))
    print("Sender:", sender_auth.line(sender_auth.check(msg)))
    print("To:", header(msg.get("To")), "| Cc:", header(msg.get("Cc")))
    print("Subject:", header(msg.get("Subject")))
    for part in msg.walk():
        if part.get_filename():
            print("Attachment:", header(part.get_filename()), part.get_content_type())
    body = plain_text(msg).strip()
    print(body if limit is None else body[:limit])


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    default_env = os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", default_env))
    ap.add_argument("--days", type=int, default=2)
    ap.add_argument("--full", help="comma-separated message numbers from a digest")
    ap.add_argument("--save", help="directory for the attachments of --full messages")
    ap.add_argument("--uid", action="store_true", help="--full names UIDs, as watch_mail.py prints them")
    ap.add_argument("--chars", type=int, default=500, help="body length in a digest")
    ap.add_argument("--body", action="store_true", help="with --full: print only the message's text, no headers")
    args = ap.parse_args()

    imap = login(args.env)
    try:
        if args.full:
            for num in args.full.split(","):
                msg, labels = fetch(imap, num.strip(), args.uid)
                if args.body:
                    print(plain_text(msg).strip())
                    continue
                show(num.strip(), msg, labels, None)
                if args.save:
                    os.makedirs(args.save, exist_ok=True)
                    for part in msg.walk():
                        if part.get_filename():
                            name = f"{num.strip()}-{os.path.basename(header(part.get_filename()))}"
                            with open(os.path.join(args.save, name), "wb") as out:
                                out.write(part.get_payload(decode=True) or b"")
                            print("Saved:", os.path.join(args.save, name))
            return
        since = (datetime.date.today() - datetime.timedelta(days=args.days)).strftime("%d-%b-%Y")
        nums = imap.search(None, "SINCE", since)[1][0].split()
        print(f"{len(nums)} messages since {since} in {BOX}")
        for num in nums:
            msg, labels = fetch(imap, num)
            show(num.decode(), msg, labels, args.chars)
    finally:
        imap.logout()


if __name__ == "__main__":
    main()
