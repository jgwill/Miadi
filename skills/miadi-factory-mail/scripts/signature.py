"""A seat's signature and Message-ID, for mail a seat sends from its own alias.

A signature is a record the factory edits, one file per seat in ../signatures/<seat>.json:
the alias, the display name, a role line, a short paragraph saying who the seat is and how
to reach it, and an optional line announcing what is coming. Each text field holds one
string per language. jgwill/Miadi#1070.
"""
import json, os, re
from email.utils import formataddr, make_msgid

HERE = os.path.dirname(os.path.abspath(__file__))
SIGNATURES = os.path.normpath(os.path.join(HERE, "..", "signatures"))
SEAT_RE = re.compile(r"[a-z0-9][a-z0-9-]{0,40}")
SESSION_RE = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]{0,120}")
REQUIRED = ("seat", "address", "display_name", "role", "about", "reach")


def load(seat, root=SIGNATURES):
    if not SEAT_RE.fullmatch(seat or ""):
        raise SystemExit(f"refused: not a seat name: {seat!r}")
    path = os.path.join(root, f"{seat}.json")
    if not os.path.isfile(path):
        raise SystemExit(f"refused: no signature for seat {seat!r} in {root}")
    with open(path, encoding="utf-8") as f:
        sig = json.load(f)
    missing = [k for k in REQUIRED if k not in sig]
    if missing:
        raise SystemExit(f"refused: signature {seat!r} lacks {', '.join(missing)}")
    if sig["seat"] != seat:
        raise SystemExit(f"refused: signature file {seat!r} names seat {sig['seat']!r}")
    return sig


def check_session(session):
    if session is not None and not SESSION_RE.fullmatch(session):
        raise SystemExit(f"refused: not a session name: {session!r}")
    return session


def _text(field, lang):
    if isinstance(field, str):
        return field
    return field.get(lang) or field.get("en") or ""


def sender(sig):
    return formataddr((sig["display_name"], sig["address"]))


def render(sig, lang="en", session=None):
    check_session(session)
    clause = _text(sig.get("session_clause", " ({name})"), lang).format(name=session) if session else ""
    lines = ["-- ", sig["display_name"], f"{_text(sig['role'], lang)} · {sig['address']}", "",
             _text(sig["about"], lang), _text(sig["reach"], lang).format(session=clause)]
    soon = sig.get("soon") or {}
    if soon.get("enabled") and _text(soon, lang):
        lines += ["", _text(soon, lang)]
    return "\n".join(lines) + "\n"


def message_id(address, session=None):
    domain = address.split("@")[-1].rstrip(">")
    return make_msgid(idstring=check_session(session), domain=domain)
