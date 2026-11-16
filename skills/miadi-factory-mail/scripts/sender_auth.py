"""Is the sender of a message the one its From line names? (jgwill/Miadi#1015)

Gmail records what it checked when a message arrived in an Authentication-Results
header that it puts above every header the message came with. Only that first
header is read, and only when mx.google.com wrote it: a sender can add a header
of the same name further down.

The sender is authenticated when one of these holds, strongest first:

  dmarc  Gmail's DMARC result is pass.
  dkim   a DKIM signature passed and its domain is the From domain, or one of
         the two is inside the other.
  spf    SPF passed and the envelope sender's domain is the From domain, or
         one of the two is inside the other.

Otherwise it is not, and `detail` says what was found. A Reply-To naming another
address than From is reported apart: an answer goes to Reply-To, so a forged
message could send the factory's answer somewhere else.

Stdlib only. The scripts beside it load it by path (python -I leaves the script's
folder out of sys.path).
"""
import re
from email.utils import parseaddr

AUTHSERV = "mx.google.com"


def _domain(value):
    value = (value or "").strip().lower().lstrip("@")
    return value.rsplit("@", 1)[-1]


def _aligned(a, b):
    return bool(a and b) and (a == b or a.endswith("." + b) or b.endswith("." + a))


def _results(text):
    """The authserv-id and each (method, result, properties) of one Authentication-Results value."""
    text = re.sub(r"\([^()]*\)", " ", " ".join(text.split()))
    parts = [part.strip() for part in text.split(";")]
    authserv = parts[0].split()[0].lower() if parts and parts[0] else ""
    found = []
    for part in parts[1:]:
        match = re.match(r"([a-z0-9-]+)\s*=\s*([a-z]+)(.*)", part, re.I)
        if match:
            props = {key.lower(): value for key, value in re.findall(r"([a-z]+\.[a-z-]+)\s*=\s*(\S+)", match.group(3), re.I)}
            found.append((match.group(1).lower(), match.group(2).lower(), props))
    return authserv, found


def check(msg):
    """The verdict for one email.message.Message: a dict the watcher hands to the mail service."""
    sender = parseaddr(str(msg.get("From") or ""))[1].lower()
    from_domain = _domain(sender)
    out = {"authenticated": False, "by": None, "detail": ""}
    reply_to = parseaddr(str(msg.get("Reply-To") or ""))[1].lower()
    if reply_to and reply_to != sender:
        out["reply_to"] = reply_to
    headers = msg.get_all("Authentication-Results") or []
    authserv, results = _results(str(headers[0])) if headers else ("", [])
    if authserv != AUTHSERV:
        out["detail"] = f"no Authentication-Results written by {AUTHSERV}"
        return out
    spf, dkim, dmarc = None, [], None
    for method, result, props in results:
        if method == "dmarc":
            dmarc = result
        elif method == "spf":
            spf = (result, _domain(props.get("smtp.mailfrom") or props.get("smtp.helo")))
        elif method == "dkim":
            dkim.append((result, _domain(props.get("header.d") or props.get("header.i"))))
    if dmarc == "pass":
        out["by"] = "dmarc"
    elif any(result == "pass" and _aligned(domain, from_domain) for result, domain in dkim):
        out["by"] = "dkim"
    elif spf and spf[0] == "pass" and _aligned(spf[1], from_domain):
        out["by"] = "spf"
    out["authenticated"] = out["by"] is not None
    said = [f"from {from_domain or 'no address'}"]
    said.append(f"dmarc {dmarc}" if dmarc else "no dmarc result")
    said += [f"dkim {result} for {domain or '?'}" for result, domain in dkim] or ["no dkim result"]
    said.append(f"spf {spf[0]} for {spf[1] or '?'}" if spf else "no spf result")
    out["detail"] = ", ".join(said)
    return out


def line(verdict):
    """One line for a person reading the watcher or the digest."""
    head = f"authenticated by {verdict['by']}" if verdict["authenticated"] else "NOT authenticated"
    tail = f"; Reply-To {verdict['reply_to']} differs from From" if verdict.get("reply_to") else ""
    return f"{head} ({verdict['detail']}){tail}"
