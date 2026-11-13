#!/usr/bin/env python3
"""Watch the factory mailbox and print one line per message that arrives.

Read-only, like read_mail.py: it remembers the highest UID in [Gmail]/All Mail
when it starts and prints each newer message the factory did not send itself.
One line per message, so a Monitor turns each arrival into one event:

  MAIL <uid> | <date> | <from> | <subject> | attachments: <names>

Then read it whole with read_mail.py --full <uid>. A failed poll prints one
"MAIL-WATCH error" line and the watch goes on.

  watch_mail.py                 poll every 30 s
  watch_mail.py --every 60
  watch_mail.py --since-uid 57  also report everything after UID 57
  watch_mail.py --once          exit after the first message, for a background wait
"""
import argparse, email, imaplib, os, re, sys, time
from email.header import decode_header, make_header
from urllib.parse import unquote, urlparse

BOX = '"[Gmail]/All Mail"'


def header(value):
    try:
        return str(make_header(decode_header(value or ""))).replace("\n", " ")
    except Exception:
        return (value or "").replace("\n", " ")


def credentials(env_path):
    text = open(env_path, encoding="utf-8").read()
    match = re.search(r'^(?:export )?MIADI_SMTP_URL="?([^"\n]+)"?', text, re.M)
    if not match:
        raise SystemExit(f"MIADI_SMTP_URL is not set in {env_path}")
    url = urlparse(match.group(1))
    return unquote(url.username), unquote(url.password)


def connect(user, password):
    imap = imaplib.IMAP4_SSL("imap.gmail.com", 993)
    imap.login(user, password)
    imap.select(BOX, readonly=True)
    return imap


def max_uid(imap):
    uids = imap.uid("search", None, "ALL")[1][0].split()
    return int(uids[-1]) if uids else 0


def report(imap, uid, own):
    data = imap.uid("fetch", str(uid), "(BODY.PEEK[HEADER] BODYSTRUCTURE X-GM-LABELS)")[1]
    head = next((part for part in data if isinstance(part, tuple)), None)
    if not head:
        return False
    meta = head[0].decode(errors="replace")
    if "\\\\Sent" in meta or "\\Sent" in meta:
        return False
    msg = email.message_from_bytes(head[1])
    sender = header(msg.get("From"))
    if own and own.lower() in sender.lower():
        return False
    structure = " ".join(p.decode(errors="replace") if isinstance(p, bytes) else str(p) for part in data for p in (part if isinstance(part, tuple) else (part,)))
    names = list(dict.fromkeys(re.findall(r'"(?:name|filename)"\s+"([^"]+)"', structure, re.I)))
    print(f"MAIL {uid} | {msg.get('Date')} | {sender} | {header(msg.get('Subject'))} | attachments: {', '.join(names) or 'none'}", flush=True)
    return True


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))))
    ap.add_argument("--every", type=int, default=30)
    ap.add_argument("--since-uid", type=int)
    ap.add_argument("--once", action="store_true", help="exit after the first message reported, for a background wait")
    args = ap.parse_args()

    user, password = credentials(args.env)
    imap = connect(user, password)
    last = args.since_uid if args.since_uid is not None else max_uid(imap)
    print(f"MAIL-WATCH armed after UID {last} in {BOX}", flush=True)
    while True:
        try:
            imap.noop()
            imap.select(BOX, readonly=True)
            uids = [int(u) for u in imap.uid("search", None, f"UID {last + 1}:*")[1][0].split()]
            for uid in sorted(u for u in uids if u > last):
                reported = report(imap, uid, user)
                last = uid
                if reported and args.once:
                    imap.logout()
                    return
        except Exception as err:
            print(f"MAIL-WATCH error: {err}", flush=True)
            try:
                imap = connect(user, password)
            except Exception:
                pass
        time.sleep(args.every)


if __name__ == "__main__":
    main()
