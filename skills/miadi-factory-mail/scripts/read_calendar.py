#!/usr/bin/env python3
"""List the events in the factory's own Google Calendar, read-only.

  read_calendar.py                       the next 14 days, one line per event
  read_calendar.py --days 30
  read_calendar.py --from 2026-11-19 --to 2026-11-27
  read_calendar.py --json                one JSON object per event
  read_calendar.py --state FILE          also say what changed since the last run
                                         that used FILE, then keep this run in it
  read_calendar.py --json --state FILE   only the changes, one JSON object each:
                                         {"change": "added"|"changed"|"removed", "event": {...}}

The same Google app password that reads the factory's mail (MIADI_SMTP_URL in
the repository's .env) opens its calendar over CalDAV, at Google's older door
https://www.google.com/calendar/dav/<login>/events/ (rispecs/factory-calendar,
01-current-reality.md). The credential is parsed in memory and never printed.

The script only sends REPORT, which reads. It has no code that writes,
changes or deletes an event, and it sends no invitation: those wait on
Guillaume (CD2's write half and D14 in rispecs/factory-calendar/STATUS.md).

For each event it says: its UID (with RECURRENCE-ID for one occurrence), its
SEQUENCE, start and end, summary, location, organizer, status, the factory's
own answer (PARTSTAT on the attendee line that is a factory address), how many
attendees, whether it repeats, and the relation lines of the spec's section 1
(Ceremony:, Circle:, Episode:, Closing:) when its description carries them.
The description's text itself is never printed: an event's description is
written by its organizer, and it is read here only for those lines.

--state compares by UID and RECURRENCE-ID with the previous run and prints
ADDED, CHANGED (the fields that differ) and REMOVED. The first run with a new
FILE keeps the events it finds and reports none of them, as the mail service
starts after the newest message. Nothing is recorded
anywhere else: a calendar change becomes a fact on the event path only once
the fact's name is chosen (CD6).

Stdlib only; run with /usr/bin/python3 -I (skills/miadi-python-env).
"""
import argparse, base64, datetime, json, os, re, sys, urllib.error, urllib.request
import xml.etree.ElementTree as ET
from email.utils import parseaddr
from urllib.parse import unquote, urlparse

DAV = "https://www.google.com/calendar/dav/{login}/events/"
NS = {"d": "DAV:", "c": "urn:ietf:params:xml:ns:caldav"}
MAX_BYTES = 8 * 1024 * 1024
RELATIONS = ("Ceremony", "Circle", "Episode", "Closing")
COMPARED = ("sequence", "start", "end", "summary", "location", "status", "organizer", "my_answer", "attendees", "relations", "etag")


def env_value(text, name):
    match = re.search(rf'^(?:export )?{name}="?([^"\n]+)"?', text, re.M)
    if not match:
        raise SystemExit(f"{name} is not set")
    return match.group(1)


def unfold(text):
    """iCalendar content lines, with folded continuation lines joined (RFC 5545 3.1)."""
    return re.sub(r"\r?\n[ \t]", "", text).splitlines()


def unescape(value):
    """A TEXT value as written, with RFC 5545 3.3.11 escapes read."""
    return re.sub(r"\\([\\;,nN])", lambda m: "\n" if m.group(1) in "nN" else m.group(1), value)


def prop(line):
    """(NAME, {PARAM: value}, value) of one content line."""
    # A quoted parameter value may hold a colon: the value starts after the first unquoted ':'.
    in_quote, cut = False, len(line)
    for i, ch in enumerate(line):
        if ch == '"':
            in_quote = not in_quote
        elif ch == ":" and not in_quote:
            cut = i
            break
    head, value = line[:cut], line[cut + 1:]
    parts = head.split(";")
    params = {}
    for p in parts[1:]:
        k, _, v = p.partition("=")
        params[k.upper()] = v.strip('"')
    return parts[0].upper(), params, value


def when(line):
    """A DTSTART or DTEND as ISO 8601: with its TZID when it has one, Z for UTC, a bare date for all-day."""
    _, params, value = prop(line)
    value = value.strip()
    if re.fullmatch(r"\d{8}", value):
        return f"{value[:4]}-{value[4:6]}-{value[6:]}"
    m = re.fullmatch(r"(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)", value)
    if not m:
        return value
    iso = f"{m[1]}-{m[2]}-{m[3]}T{m[4]}:{m[5]}:{m[6]}" + ("Z" if m[7] else "")
    return f"{iso} {params['TZID']}" if params.get("TZID") and not m[7] else iso


def mailto(value):
    match = re.search(r"mailto:([^\s;]+)", value, re.I)
    return match.group(1).lower() if match else ""


def events_of(calendar_text, ours, href="", etag=""):
    """Each VEVENT of one calendar object, as a dict."""
    blocks, event = [], None
    for row in unfold(calendar_text):
        upper = row.upper()
        if upper == "BEGIN:VEVENT":
            event = []
            continue
        if upper == "END:VEVENT" and event is not None:
            blocks.append(event)
            event = None
            continue
        if event is not None:
            event.append(row)
    found = []
    for rows in blocks:
        e = {"uid": "", "recurrence_id": "", "sequence": 0, "start": "", "end": "", "summary": "", "location": "",
             "status": "", "organizer": "", "my_answer": "", "attendees": 0, "recurring": False, "relations": {},
             "last_modified": "", "href": href, "etag": etag}
        for row in rows:
            name, params, value = prop(row)
            if name == "UID":
                e["uid"] = value
            elif name == "RECURRENCE-ID":
                e["recurrence_id"] = when(row)
            elif name == "SEQUENCE" and value.strip().isdigit():
                e["sequence"] = int(value)
            elif name == "DTSTART":
                e["start"] = when(row)
            elif name == "DTEND":
                e["end"] = when(row)
            elif name == "SUMMARY":
                e["summary"] = unescape(value)[:300]
            elif name == "LOCATION":
                e["location"] = unescape(value)[:300]
            elif name == "STATUS":
                e["status"] = value.upper()
            elif name == "ORGANIZER":
                e["organizer"] = mailto(value)
            elif name == "RRULE":
                e["recurring"] = True
            elif name == "LAST-MODIFIED":
                e["last_modified"] = when(row)
            elif name == "ATTENDEE":
                e["attendees"] += 1
                if mailto(value) in ours:
                    e["my_answer"] = params.get("PARTSTAT", "NEEDS-ACTION").upper()
            elif name == "DESCRIPTION":
                for text_line in unescape(value).splitlines():
                    m = re.match(rf"^\s*({'|'.join(RELATIONS)})\s*:\s*(\S.*?)\s*$", text_line)
                    if m:
                        e["relations"][m.group(1).lower()] = m.group(2)[:300]
        found.append(e)
    return found


def parse_multistatus(xml_bytes, ours):
    """Every event in a CalDAV multistatus answer."""
    root = ET.fromstring(xml_bytes)
    events = []
    for response in root.findall("d:response", NS):
        href = (response.findtext("d:href", default="", namespaces=NS) or "").strip()
        for propstat in response.findall("d:propstat", NS):
            status = propstat.findtext("d:status", default="", namespaces=NS) or ""
            if " 200 " not in f" {status} ":
                continue
            etag = (propstat.findtext("d:prop/d:getetag", default="", namespaces=NS) or "").strip()
            data = propstat.findtext("d:prop/c:calendar-data", default="", namespaces=NS) or ""
            if data:
                events.extend(events_of(data.replace("\r", ""), ours, href, etag))
    return sorted(events, key=lambda e: (e["start"], e["uid"], e["recurrence_id"]))


def query(start, end):
    """The REPORT body: every VEVENT that overlaps [start, end), both UTC."""
    fmt = "%Y%m%dT%H%M%SZ"
    return (
        '<?xml version="1.0" encoding="utf-8"?>'
        '<c:calendar-query xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav">'
        "<d:prop><d:getetag/><c:calendar-data/></d:prop>"
        '<c:filter><c:comp-filter name="VCALENDAR"><c:comp-filter name="VEVENT">'
        f'<c:time-range start="{start.strftime(fmt)}" end="{end.strftime(fmt)}"/>'
        "</c:comp-filter></c:comp-filter></c:filter></c:calendar-query>"
    ).encode("utf-8")


def fetch(login, password, start, end):
    """The calendar's answer to one REPORT. REPORT reads: nothing else is ever sent."""
    auth = "Basic " + base64.b64encode(f"{login}:{password}".encode()).decode()
    req = urllib.request.Request(DAV.format(login=login), data=query(start, end), method="REPORT",
                                 headers={"Authorization": auth, "Depth": "1", "Content-Type": "application/xml; charset=utf-8"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            body = r.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as err:
        raise SystemExit(f"the calendar answered {err.code}: {err.reason}")
    if len(body) > MAX_BYTES:
        raise SystemExit(f"the calendar's answer is larger than {MAX_BYTES} bytes: narrow --from and --to")
    return body


def key(e):
    return f"{e['uid']}#{e['recurrence_id']}" if e["recurrence_id"] else e["uid"]


def changes(previous, events):
    """(added, changed with the fields that differ, removed), by UID and RECURRENCE-ID."""
    now = {key(e): e for e in events}
    added = [now[k] for k in now if k not in previous]
    removed = [previous[k] for k in previous if k not in now]
    changed = []
    for k in now:
        if k in previous:
            fields = [f for f in COMPARED if previous[k].get(f) != now[k].get(f)]
            if fields:
                changed.append((now[k], fields, previous[k]))
    return added, changed, removed


def line(e):
    when_ = f"{e['start']} → {e['end']}" if e["end"] else e["start"]
    rel = " ".join(f"{k}={v}" for k, v in e["relations"].items())
    return (f"EVENT {when_} | {e['summary'] or '(no title)'} | uid {key(e)} seq {e['sequence']}"
            f" | {e['status'] or 'no status'} | organizer {e['organizer'] or '-'} | factory {e['my_answer'] or 'not invited'}"
            f" | {e['attendees']} attendees{' | repeats' if e['recurring'] else ''}{' | ' + rel if rel else ''}")


def main():
    here = os.path.dirname(os.path.abspath(__file__))
    ap = argparse.ArgumentParser(description="List the factory calendar's events, read-only.")
    ap.add_argument("--env", default=os.environ.get("MIADI_ENV_FILE", os.path.normpath(os.path.join(here, "..", "..", "..", ".env"))))
    ap.add_argument("--from", dest="start", help="first day, YYYY-MM-DD (default: today, UTC)")
    ap.add_argument("--to", dest="end", help="the day after the last, YYYY-MM-DD")
    ap.add_argument("--days", type=int, default=14, help="how many days from --from when --to is not given")
    ap.add_argument("--json", action="store_true", help="one JSON object per event")
    ap.add_argument("--state", help="a file holding the previous run's events: say what changed, then keep this run in it")
    args = ap.parse_args()

    day = lambda s: datetime.datetime.strptime(s, "%Y-%m-%d").replace(tzinfo=datetime.timezone.utc)
    start = day(args.start) if args.start else datetime.datetime.now(datetime.timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
    end = day(args.end) if args.end else start + datetime.timedelta(days=args.days)
    if end <= start:
        raise SystemExit("--to must come after --from")

    text = open(args.env, encoding="utf-8").read()
    url = urlparse(env_value(text, "MIADI_SMTP_URL"))
    login, password = unquote(url.username), unquote(url.password)
    ours = {login.lower(), parseaddr(env_value(text, "MIADI_MAIL_FROM"))[1].lower()}

    events = parse_multistatus(fetch(login, password, start, end), ours)
    if not (args.json and args.state):
        # With --json and --state, only the changes are printed: one object per change.
        for e in events:
            print(json.dumps(e, ensure_ascii=False) if args.json else line(e))
    if not args.json:
        print(f"{len(events)} events from {start:%Y-%m-%d} to {end:%Y-%m-%d} (UTC) in {login}'s calendar")

    if args.state:
        previous = None
        if not os.path.exists(args.state):
            # Like the mail service's first start: the first run keeps what is there and reports nothing.
            print(json.dumps({"state": "started", "events": len(events)}) if args.json else f"STATE {args.state} started: {len(events)} events kept, nothing compared")
        else:
            with open(args.state, encoding="utf-8") as f:
                kept = json.load(f)
            if kept.get("from") == start.isoformat() and kept.get("to") == end.isoformat():
                previous = kept.get("events", {})
            else:
                print(json.dumps({"state": "other_window", "from": kept.get("from"), "to": kept.get("to")}) if args.json else f"STATE {args.state} held another window ({kept.get('from')} to {kept.get('to')}): nothing compared")
                previous = None
        if previous is not None:
            added, changed, removed = changes(previous, events)
            if args.json:
                # What a producer on the event path reads (rispecs/factory-calendar/STATUS.md, CD6).
                for e in added:
                    print(json.dumps({"change": "added", "event": e}, ensure_ascii=False))
                for e, fields, before in changed:
                    print(json.dumps({"change": "changed", "fields": fields, "before": {f: before.get(f) for f in fields}, "event": e}, ensure_ascii=False))
                for e in removed:
                    print(json.dumps({"change": "removed", "event": e}, ensure_ascii=False))
            else:
                for e in added:
                    print("ADDED", line(e))
                for e, fields, before in changed:
                    print("CHANGED", line(e), "| fields", ", ".join(f"{f}: {before.get(f)!r} → {e.get(f)!r}" for f in fields if f != "etag") or "etag only")
                for e in removed:
                    print("REMOVED", line(e))
        os.makedirs(os.path.dirname(os.path.abspath(args.state)), exist_ok=True)
        tmp = args.state + ".tmp"
        with open(tmp, "w", encoding="utf-8") as f:
            json.dump({"from": start.isoformat(), "to": end.isoformat(), "events": {key(e): e for e in events}}, f, ensure_ascii=False, indent=1)
        os.replace(tmp, args.state)


if __name__ == "__main__":
    sys.exit(main())
