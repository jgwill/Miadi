#!/usr/bin/env python3
"""Answer a calendar invitation that arrived in the factory mailbox.

  answer_invitation.py --uid 128 --accept [--comment "text"] [--dry-run]
  answer_invitation.py --uid 128 --tentative | --decline

The answer is an iCalendar REPLY (RFC 5546, sent by mail as RFC 6047 says),
from the factory address the invitation lists as an attendee, to its organizer.
A calendar that sent the invitation (Google Calendar, for one) reads it and
marks the factory's answer on the event, and the factory's own Google Calendar
shows it too: the same credential reads that calendar over CalDAV
(rispecs/factory-calendar/01-current-reality.md).

Refused, dry run included, when:
- the sender is not authenticated (sender_auth.py), or the organizer is not the sender;
- the message holds no invitation (a text/calendar part with METHOD:REQUEST);
- no attendee of the invitation is an address of the factory (MIADI_MAIL_FROM
  or the login), because the factory answers only for itself.

Answering reaches a person: it is sent on a person's word (jgwill/Miadi#1015).
"""
import argparse, datetime, email, imaplib, importlib.util, os, re, smtplib, sys
from email.header import decode_header, make_header
from email.message import EmailMessage
from email.utils import formatdate, make_msgid, parseaddr
from urllib.parse import unquote, urlparse

BOX = '"[Gmail]/All Mail"'
PARTSTAT = {"accept": "ACCEPTED", "tentative": "TENTATIVE", "decline": "DECLINED"}
WORD = {"accept": "Accepted", "tentative": "Tentatively accepted", "decline": "Declined"}

# python -I leaves this folder out of sys.path: the sender check is loaded by its path.
_spec = importlib.util.spec_from_file_location("sender_auth", os.path.join(os.path.dirname(os.path.abspath(__file__)), "sender_auth.py"))
sender_auth = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(sender_auth)


def env_value(text, name):
    match = re.search(rf'^(?:export )?{name}="?([^"\n]+)"?', text, re.M)
    if not match:
        raise SystemExit(f"{name} is not set")
    return match.group(1)


def unfold(text):
    """iCalendar content lines, with folded continuation lines joined (RFC 5545 3.1)."""
    return re.sub(r"\r?\n[ \t]", "", text).splitlines()


def fold(line):
    """One content line folded at 75 octets, never inside a UTF-8 character."""
    raw, out = line.encode("utf-8"), []
    while len(raw) > 75:
        cut = 75 if not out else 74
        while cut > 0 and (raw[cut] & 0xC0) == 0x80:
            cut -= 1
        out.append(raw[:cut].decode("utf-8"))
        raw = raw[cut:]
    out.append(raw.decode("utf-8"))
    return "\r\n ".join(out)


def mailto(line):
    match = re.search(r":mailto:([^\s;]+)$", line, re.I)
    return match.group(1).lower() if match else ""


def invitation(msg):
    """The unfolded lines of the first text/calendar part whose METHOD is REQUEST."""
    for part in msg.walk():
        if part.get_content_type() in ("text/calendar", "application/ics"):
            text = (part.get_payload(decode=True) or b"").decode(part.get_content_charset() or "utf-8", errors="replace")
            lines = unfold(text)
            if any(l.upper() == "METHOD:REQUEST" for l in lines):
                return lines
    return None


def reply_ics(lines, attendee_line, partstat, comment):
    """A REPLY carrying the factory's answer, for the one event of the invitation."""
    timezones, event, inside, keep = [], [], None, ("UID", "SEQUENCE", "DTSTART", "DTEND", "SUMMARY", "ORGANIZER", "RECURRENCE-ID")
    for line in lines:
        upper = line.upper()
        if upper == "BEGIN:VTIMEZONE":
            inside = "tz"
        if inside == "tz":
            timezones.append(line)
        if upper == "END:VTIMEZONE":
            inside = None
        if upper == "BEGIN:VEVENT":
            inside = "event"
            continue
        if upper == "END:VEVENT":
            inside = None
        if inside == "event" and re.split(r"[;:]", line, 1)[0].upper() in keep:
            event.append(line)
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    attendee = re.sub(r"PARTSTAT=[^;:]+", f"PARTSTAT={partstat}", attendee_line, flags=re.I)
    attendee = re.sub(r";RSVP=[^;:]+", "", attendee, flags=re.I)
    out = ["BEGIN:VCALENDAR", "PRODID:-//Miadi Factory//factory-mail//EN", "VERSION:2.0", "CALSCALE:GREGORIAN", "METHOD:REPLY", *timezones,
           "BEGIN:VEVENT", f"DTSTAMP:{stamp}", *event, attendee]
    if comment:
        out.append("COMMENT:" + comment.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n"))
    out += ["END:VEVENT", "END:VCALENDAR"]
    return "\r\n".join(fold(l) for l in out) + "\r\n"


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser()
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))))
    ap.add_argument("--uid", required=True, help="the UID of the invitation in the factory mailbox")
    answer = ap.add_mutually_exclusive_group(required=True)
    for key in PARTSTAT:
        answer.add_argument(f"--{key}", dest="answer", action="store_const", const=key)
    ap.add_argument("--comment", default="")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    text = open(args.env, encoding="utf-8").read()
    url = urlparse(env_value(text, "MIADI_SMTP_URL"))
    user, password = unquote(url.username), unquote(url.password)
    ours = {user.lower(), parseaddr(env_value(text, "MIADI_MAIL_FROM"))[1].lower()}

    imap = imaplib.IMAP4_SSL("imap.gmail.com", 993)
    imap.login(user, password)
    imap.select(BOX, readonly=True)
    found = imap.uid("fetch", args.uid, "(BODY.PEEK[])")[1]
    imap.logout()
    whole = next((part for part in found if isinstance(part, tuple)), None)
    if not whole:
        raise SystemExit(f"no message with UID {args.uid}")
    original = email.message_from_bytes(whole[1])

    verdict = sender_auth.check(original)
    sender = parseaddr(str(original.get("From") or ""))[1].lower()
    lines = invitation(original)
    if not verdict["authenticated"]:
        raise SystemExit(f"refused: the sender of UID {args.uid} is {sender_auth.line(verdict)} (jgwill/Miadi#1015)")
    if not lines:
        raise SystemExit(f"refused: UID {args.uid} holds no invitation (no text/calendar part with METHOD:REQUEST)")
    organizer = next((mailto(l) for l in lines if l.upper().startswith("ORGANIZER")), "")
    if organizer != sender:
        raise SystemExit(f"refused: the organizer {organizer or '(none)'} is not the sender {sender}")
    attendee_line = next((l for l in lines if l.upper().startswith("ATTENDEE") and mailto(l) in ours), None)
    if not attendee_line:
        raise SystemExit(f"refused: no attendee of the invitation is an address of the factory ({', '.join(sorted(ours))})")
    as_address = mailto(attendee_line)

    ics = reply_ics(lines, attendee_line, PARTSTAT[args.answer], args.comment)
    summary = next((l.split(":", 1)[1] for l in lines if l.upper().startswith("SUMMARY")), "").replace("\\,", ",").replace("\\;", ";")
    subject = str(make_header(decode_header(original.get("Subject") or "")))
    subject = re.sub(r"^(Updated )?[Ii]nvitation:\s*", "", subject) or summary
    msg = EmailMessage()
    msg["From"] = f"Miadi <{as_address}>"
    msg["To"] = organizer
    msg["Subject"] = f"{WORD[args.answer]}: {subject}"
    if original.get("Message-ID"):
        message_id = " ".join(str(original.get("Message-ID")).split())
        msg["In-Reply-To"] = message_id
        msg["References"] = message_id
    msg["Date"] = formatdate(localtime=True)
    msg["Message-ID"] = make_msgid(domain=as_address.split("@")[-1])
    words = f"Miadi ({as_address}) {WORD[args.answer].lower()} this invitation: {summary}"
    msg.set_content(words + (f"\n\n{args.comment}" if args.comment else "") + "\n")
    msg.add_alternative(ics, subtype="calendar", params={"method": "REPLY"})
    msg.add_attachment(ics.encode("utf-8"), maintype="application", subtype="ics", filename="invite.ics")

    if args.dry_run:
        for key in ("From", "To", "Subject", "In-Reply-To"):
            print(f"{key}: {msg[key]}")
        print(f"Sender check: {sender_auth.line(verdict)}")
        print()
        print(ics)
        return
    with smtplib.SMTP_SSL(url.hostname, url.port or 465) as smtp:
        smtp.login(user, password)
        refused = smtp.send_message(msg)
    print("sent", msg["Message-ID"], "to", msg["To"], "as", as_address, "answer", PARTSTAT[args.answer], "subject", msg["Subject"], "refused", refused or "none")


if __name__ == "__main__":
    sys.exit(main())
