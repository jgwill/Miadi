#!/usr/bin/env python3
"""Tests for read_calendar.py, with no network: /usr/bin/python3 -I skills/miadi-factory-mail/scripts/test_read_calendar.py"""
import importlib.util, json, os, re, unittest

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location("read_calendar", os.path.join(HERE, "read_calendar.py"))
rc = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(rc)

OURS = {"miadi@jgwill.com", "miadi@sanctuaireagentique.com"}
PRIVATE = "Words only the organizer wrote, never printed"

# A synthetic answer in the shape Google's CalDAV door gave on 2026-11-18: one object per href, its etag, its iCalendar text.
MULTISTATUS = f"""<?xml version="1.0" encoding="UTF-8"?>
<D:multistatus xmlns:D="DAV:" xmlns:caldav="urn:ietf:params:xml:ns:caldav">
 <D:response>
  <D:href>/calendar/dav/miadi@jgwill.com/events/circle-1%40google.com.ics</D:href>
  <D:propstat><D:prop><D:getetag>"111"</D:getetag><caldav:calendar-data>BEGIN:VCALENDAR&#13;
BEGIN:VEVENT&#13;
DTSTART;TZID=America/Toronto:20261119T100000&#13;
DTEND;TZID=America/Toronto:20261119T103000&#13;
UID:circle-1@google.com&#13;
SEQUENCE:2&#13;
SUMMARY:Talking circle — inquiries that go on the web page\\, and the T10 &#13;
 pilot&#13;
ORGANIZER;CN=Jean Guillaume:mailto:jeanguillaume@jgwill.com&#13;
ATTENDEE;CUTYPE=INDIVIDUAL;PARTSTAT=ACCEPTED;CN=miadi@sanctuaireagentique.com:mailto:miadi@&#13;
 sanctuaireagentique.com&#13;
ATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:ava@jgwill.com&#13;
DESCRIPTION:{PRIVATE}\\nCeremony: https://miadi.sanctuaireagentique.com/ceremony/58fe\\nCircle: miadi-circle://circle:1790787727155:2slscw\\nEpisode: miadi-chronicle://573&#13;
STATUS:CONFIRMED&#13;
END:VEVENT&#13;
END:VCALENDAR&#13;
</caldav:calendar-data></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat>
 </D:response>
 <D:response>
  <D:href>/calendar/dav/miadi@jgwill.com/events/weekly.ics</D:href>
  <D:propstat><D:prop><D:getetag>"222"</D:getetag><caldav:calendar-data>BEGIN:VCALENDAR
BEGIN:VEVENT
DTSTART;VALUE=DATE:20261120
DTEND;VALUE=DATE:20261121
RRULE:FREQ=WEEKLY;BYDAY=FR
UID:weekly@example.org
SUMMARY:A day off
STATUS:CANCELLED
ORGANIZER:mailto:someone@example.org
END:VEVENT
BEGIN:VEVENT
RECURRENCE-ID:20261127T150000Z
DTSTART:20261127T160000Z
DTEND:20261127T170000Z
UID:weekly@example.org
SEQUENCE:1
SUMMARY:A day off\\; moved
ATTENDEE;CN="Mia: the factory";PARTSTAT=TENTATIVE:mailto:miadi@jgwill.com
END:VEVENT
END:VCALENDAR
</caldav:calendar-data></D:prop><D:status>HTTP/1.1 200 OK</D:status></D:propstat>
 </D:response>
 <D:response>
  <D:href>/calendar/dav/miadi@jgwill.com/events/gone.ics</D:href>
  <D:propstat><D:prop><D:getetag/></D:prop><D:status>HTTP/1.1 404 Not Found</D:status></D:propstat>
 </D:response>
</D:multistatus>""".encode("utf-8")


class ReadCalendar(unittest.TestCase):
    def setUp(self):
        self.events = rc.parse_multistatus(MULTISTATUS, OURS)
        self.by = {rc.key(e): e for e in self.events}

    def test_every_event_is_read_and_a_failed_part_is_skipped(self):
        self.assertEqual(sorted(self.by), ["circle-1@google.com", "weekly@example.org", "weekly@example.org#2026-11-27T15:00:00Z"])

    def test_a_folded_summary_with_an_escaped_comma_reads_as_written(self):
        e = self.by["circle-1@google.com"]
        self.assertEqual(e["summary"], "Talking circle — inquiries that go on the web page, and the T10 pilot")
        self.assertEqual(e["start"], "2026-11-19T10:00:00 America/Toronto")
        self.assertEqual(e["end"], "2026-11-19T10:30:00 America/Toronto")
        self.assertEqual((e["sequence"], e["status"], e["etag"]), (2, "CONFIRMED", '"111"'))
        self.assertEqual(e["organizer"], "jeanguillaume@jgwill.com")

    def test_the_factory_answer_is_its_own_attendee_line_even_folded_inside_the_address(self):
        e = self.by["circle-1@google.com"]
        self.assertEqual(e["my_answer"], "ACCEPTED")
        self.assertEqual(e["attendees"], 2)

    def test_a_quoted_parameter_holding_a_colon_does_not_cut_the_value(self):
        e = self.by["weekly@example.org#2026-11-27T15:00:00Z"]
        self.assertEqual(e["my_answer"], "TENTATIVE")
        self.assertEqual(e["summary"], "A day off; moved")

    def test_relation_lines_are_read_and_the_description_itself_never_kept(self):
        e = self.by["circle-1@google.com"]
        self.assertEqual(e["relations"], {
            "ceremony": "https://miadi.sanctuaireagentique.com/ceremony/58fe",
            "circle": "miadi-circle://circle:1790787727155:2slscw",
            "episode": "miadi-chronicle://573",
        })
        self.assertNotIn(PRIVATE, json.dumps(self.events))
        self.assertNotIn(PRIVATE, "\n".join(rc.line(x) for x in self.events))

    def test_an_all_day_repeating_cancelled_event_not_addressed_to_the_factory(self):
        e = self.by["weekly@example.org"]
        self.assertEqual((e["start"], e["end"], e["recurring"], e["status"], e["my_answer"]), ("2026-11-20", "2026-11-21", True, "CANCELLED", ""))
        self.assertIn("factory not invited", rc.line(e))

    def test_changes_say_what_was_added_changed_and_removed(self):
        previous = {k: dict(v) for k, v in self.by.items()}
        previous["circle-1@google.com"]["start"] = "2026-11-19T09:00:00 America/Toronto"
        previous["circle-1@google.com"]["sequence"] = 1
        previous["old@example.org"] = {**previous["weekly@example.org"], "uid": "old@example.org"}
        del previous["weekly@example.org#2026-11-27T15:00:00Z"]
        added, changed, removed = rc.changes(previous, self.events)
        self.assertEqual([rc.key(e) for e in added], ["weekly@example.org#2026-11-27T15:00:00Z"])
        self.assertEqual([(rc.key(e), fields) for e, fields, _ in changed], [("circle-1@google.com", ["sequence", "start"])])
        self.assertEqual([e["uid"] for e in removed], ["old@example.org"])

    def test_the_query_asks_for_events_overlapping_the_window_in_utc(self):
        import datetime
        utc = datetime.timezone.utc
        body = rc.query(datetime.datetime(2026, 11, 19, tzinfo=utc), datetime.datetime(2026, 12, 3, tzinfo=utc)).decode()
        self.assertIn('<c:time-range start="20261119T000000Z" end="20261203T000000Z"/>', body)

    def test_the_script_can_only_read(self):
        with open(os.path.join(HERE, "read_calendar.py"), encoding="utf-8") as f:
            source = f.read()
        self.assertEqual(re.findall(r'method="([A-Z]+)"', source), ["REPORT"])
        for verb in ("PUT", "DELETE", "PROPPATCH", "MKCALENDAR", "MOVE", "COPY", "POST"):
            self.assertNotRegex(source, rf'method="{verb}"')
        self.assertNotIn("smtplib", source)


if __name__ == "__main__":
    unittest.main(verbosity=2)
