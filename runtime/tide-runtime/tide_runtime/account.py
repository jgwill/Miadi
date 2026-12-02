# Ref: jgwill/Miadi#1162
"""The Unix account a terminal runs in: ``{"host": <hostname -s>, "user": <id -un>}``.

Its address is ``<user>@<host>``, the string a draft event's ``{"kind": "local-user"}`` actor
carries as its id, and the pair is what the medicine wheel stores in a person's
``local_accounts``. The contract names it ``TideAccount`` (``@miadi/tide-contract``).

A live pane belongs to the account whose tmux server holds it, which is the account this
process reads it as. A record written earlier names its own account, or none.
"""

from __future__ import annotations

import os
import pwd
import socket


def local_account() -> dict[str, str] | None:
    """The account this process runs in, or None when its user or host has no name."""
    host = socket.gethostname().split(".")[0]
    try:
        user = pwd.getpwuid(os.geteuid()).pw_name
    except KeyError:
        user = ""
    if not host or not user:
        return None
    return {"host": host, "user": user}


def account_from_record(record: dict) -> dict[str, str] | None:
    """The account a binding line names, or None while it names no ``user`` (jgwill/Miadi#1085, S1)."""
    host, user = record.get("host"), record.get("user")
    if isinstance(host, str) and host and isinstance(user, str) and user:
        return {"host": host, "user": user}
    return None
