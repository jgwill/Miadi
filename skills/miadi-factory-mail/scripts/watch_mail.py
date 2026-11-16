#!/usr/bin/env python3
"""Watch the factory mailbox and print one line per message that arrives.

Read-only, like read_mail.py: it remembers the highest UID in [Gmail]/All Mail
when it starts and prints each newer message the factory did not send itself.
One line per message, so a Monitor turns each arrival into one event:

  MAIL <uid> | <date> | <from> | <subject> | attachments: <names> | sender: <check>

The sender check (sender_auth.py, jgwill/Miadi#1015) reads what Gmail verified
on arrival: "authenticated by dmarc|dkim|spf (...)" or "NOT authenticated (...)",
and says when Reply-To names another address than From.

Then read it whole with read_mail.py --full <uid>. A failed poll prints one
"MAIL-WATCH error" line and the watch goes on.

  watch_mail.py                 poll every 30 s
  watch_mail.py --every 60
  watch_mail.py --since-uid 57  also report everything after UID 57
  watch_mail.py --once          exit after the first message, for a background wait
  watch_mail.py --json          one JSON object per line, for the service (mail_events.mjs)

--json is what the mail service reads (jgwill/Miadi#1024). Each arrival is one
native "mail.received": the mailbox, the UID, the sender, the subject, the
Message-ID, In-Reply-To, References, the mailbox's thread id, the attachment
names and the sender check ("authentication"). Never the body. The first line says the UID the watch is armed after,
and a failed poll is one "mail.watch.error" line.

--self-inbox also reports what the factory sent to itself (a message that is
both sent and in the Inbox), so the service can be tested with a message from
the factory to the factory. What the factory sent to other people stays out.
"""
import argparse, datetime, email, imaplib, importlib.util, json, os, re, sys, time
from email.header import decode_header, make_header
from email.utils import parseaddr, parsedate_to_datetime
from urllib.parse import unquote, urlparse

BOX = '"[Gmail]/All Mail"'

# python -I leaves this folder out of sys.path: the sender check is loaded by its path.
_spec = importlib.util.spec_from_file_location("sender_auth", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sender_auth.py"))
sender_auth = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sender_auth)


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


def describe(imap, uid, own, self_inbox=False):
    """What one message says about itself, or None when the factory sent it."""
    data = imap.uid("fetch", str(uid), "(BODY.PEEK[HEADER] BODYSTRUCTURE X-GM-LABELS X-GM-THRID)")[1]
    head = next((part for part in data if isinstance(part, tuple)), None)
    if not head:
        return None
    # Everything the server said about the message, without the header text itself.
    meta = " ".join((part[0] if isinstance(part, tuple) else part).decode(errors="replace") for part in data if isinstance(part, (tuple, bytes)))
    labels = re.search(r"X-GM-LABELS \((.*?)\)", meta)
    labels = labels.group(1) if labels else ""
    msg = email.message_from_bytes(head[1])
    sender = header(msg.get("From"))
    own_send = "\\Sent" in labels or bool(own and own.lower() in sender.lower())
    if own_send and not (self_inbox and "\\Inbox" in labels):
        return None
    thread = re.search(r"X-GM-THRID (\d+)", meta)
    names = list(dict.fromkeys(re.findall(r'"(?:name|filename)"\s+"([^"]+)"', meta, re.I)))
    name, address = parseaddr(sender)
    try:
        sent = parsedate_to_datetime(msg.get("Date"))
        if sent.tzinfo is None:
            sent = sent.replace(tzinfo=datetime.timezone.utc)
        sent_at = sent.isoformat()
    except Exception:
        sent_at = None
    ids = lambda value: re.findall(r"<[^\s<>]+>", value or "")
    return {
        "uid": uid,
        "date": msg.get("Date"),
        "sender": sender,
        "from": {"name": name, "address": address},
        "subject": header(msg.get("Subject")),
        "message_id": (ids(msg.get("Message-ID")) or [None])[0],
        "in_reply_to": (ids(msg.get("In-Reply-To")) or [None])[0],
        "references": ids(msg.get("References")),
        "thread_id": thread.group(1) if thread else None,
        "sent_at": sent_at,
        "attachments": names,
        "authentication": sender_auth.check(msg),
    }


def report(imap, uid, own, as_json=False, self_inbox=False):
    found = describe(imap, uid, own, self_inbox)
    if not found:
        return False
    if as_json:
        native = {"event": "mail.received", "mailbox": own}
        native.update({key: found[key] for key in ("uid", "message_id", "in_reply_to", "references", "thread_id", "from", "subject", "sent_at", "attachments", "authentication")})
        print(json.dumps(native, ensure_ascii=False), flush=True)
    else:
        print(f"MAIL {uid} | {found['date']} | {found['sender']} | {found['subject']} | attachments: {', '.join(found['attachments']) or 'none'} | sender: {sender_auth.line(found['authentication'])}", flush=True)
    return True


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))))
    ap.add_argument("--every", type=int, default=30)
    ap.add_argument("--since-uid", type=int)
    ap.add_argument("--once", action="store_true", help="exit after the first message reported, for a background wait")
    ap.add_argument("--json", action="store_true", help="one JSON object per line: what the mail service reads")
    ap.add_argument("--self-inbox", action="store_true", help="also report what the factory sent to itself")
    args = ap.parse_args()

    user, password = credentials(args.env)
    imap = connect(user, password)
    last = args.since_uid if args.since_uid is not None else max_uid(imap)
    if args.json:
        print(json.dumps({"event": "mail.watch.armed", "mailbox": user, "after_uid": last}), flush=True)
    else:
        print(f"MAIL-WATCH armed after UID {last} in {BOX}", flush=True)
    while True:
        try:
            imap.noop()
            imap.select(BOX, readonly=True)
            uids = [int(u) for u in imap.uid("search", None, f"UID {last + 1}:*")[1][0].split()]
            for uid in sorted(u for u in uids if u > last):
                reported = report(imap, uid, user, args.json, args.self_inbox)
                last = uid
                if reported and args.once:
                    imap.logout()
                    return
        except Exception as err:
            if args.json:
                print(json.dumps({"event": "mail.watch.error", "error": str(err)[:300]}), flush=True)
            else:
                print(f"MAIL-WATCH error: {err}", flush=True)
            try:
                imap = connect(user, password)
            except Exception:
                pass
        time.sleep(args.every)


if __name__ == "__main__":
    main()
