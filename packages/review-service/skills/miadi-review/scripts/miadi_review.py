#!/usr/bin/env python3
"""Small standard-library client for the Miadi Review API."""

from __future__ import annotations

import argparse
import hashlib
import hmac
import json
import os
import re
import shlex
import socket
import sys
import time
import unicodedata
import urllib.error
import urllib.parse
import urllib.request
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

DEFAULT_BASE_URL = "https://miadi-review-service.vercel.app"
DEFAULT_ENV_FILE = Path.home() / ".env"
DEFAULT_FACTORY_URL = "http://127.0.0.1:3335"
REVIEW_KIND_RE = re.compile(r"^[a-z][a-z0-9]*(?:-[a-z0-9]+){0,5}$")
SKILL_ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CACHE_DIR = SKILL_ROOT / "cache"
SAFE_CACHE_COMPONENT_RE = re.compile(r"^[A-Za-z0-9._-]+$")
REVIEW_ID_RE = re.compile(
    r"^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$",
    re.IGNORECASE,
)
MEDIA_REVIEW_TITLE_PREFIX_RE = re.compile(
    r"^media(?:\s*-\s*|\s+)review\s*:\s*", re.IGNORECASE
)
YOUTUBE_URL_RE = re.compile(
    r"https?://(?:www\.)?(?:youtube\.com/(?:watch\?[^\s<>()]*v=|shorts/|live/)|youtu\.be/)[^\s<>()]+",
    re.IGNORECASE,
)
TRAILING_MARKDOWN_PUNCTUATION = ".,;:!?)]}>`'\""


class ClientError(RuntimeError):
    """A safe, user-facing client error."""


class RequestTimeout(ClientError):
    """A request timed out and may be safe to retry idempotently."""


def resolve_path(value: str) -> Path:
    """Resolve normal paths and agent-style @path references."""
    candidate = Path(value).expanduser()
    if candidate.exists() or not value.startswith("@"):
        return candidate
    return Path(value[1:]).expanduser()


def read_text_file(value: str) -> tuple[Path, str]:
    path = resolve_path(value)
    if not path.is_file():
        raise ClientError(f"File not found: {path}")
    try:
        return path, path.read_text(encoding="utf-8")
    except UnicodeDecodeError as exc:
        raise ClientError(f"File is not valid UTF-8: {path}") from exc


def extract_youtube_url(markdown: str) -> str:
    field_match = re.search(
        r"^\s*(?:\*\*)?Video URL:(?:\*\*)?\s*(https?://\S+)",
        markdown,
        re.IGNORECASE | re.MULTILINE,
    )
    if field_match:
        candidate = field_match.group(1).rstrip(TRAILING_MARKDOWN_PUNCTUATION)
        validate_youtube_url(candidate)
        return candidate

    match = YOUTUBE_URL_RE.search(markdown)
    if not match:
        raise ClientError(
            "No YouTube URL found. Add a 'Video URL:' field or pass --url explicitly."
        )
    candidate = match.group(0).rstrip(TRAILING_MARKDOWN_PUNCTUATION)
    validate_youtube_url(candidate)
    return candidate


def normalize_import_markdown(markdown: str) -> tuple[str, str | None]:
    """Remove a Media-Review wrapper label from the first H1 outside fences."""
    lines = markdown.splitlines(keepends=True)
    fence: str | None = None

    for index, line in enumerate(lines):
        body = line.rstrip("\r\n")
        ending = line[len(body) :]
        fence_match = re.match(r"^\s*(`{3,}|~{3,})", body)
        if fence_match:
            marker = fence_match.group(1)[0]
            if fence == marker:
                fence = None
            elif fence is None:
                fence = marker
            continue
        if fence is not None:
            continue

        heading = re.match(r"^#\s+(.+?)\s*#*\s*$", body)
        if not heading:
            continue
        title = heading.group(1).strip()
        normalized = MEDIA_REVIEW_TITLE_PREFIX_RE.sub("", title, count=1).strip()
        if normalized and normalized != title:
            lines[index] = f"# {normalized}{ending}"
            return "".join(lines), normalized
        return markdown, None

    return markdown, None


def validate_youtube_url(value: str) -> None:
    parsed = urllib.parse.urlparse(value)
    host = (parsed.hostname or "").lower()
    if parsed.scheme not in {"http", "https"} or host not in {
        "youtube.com",
        "www.youtube.com",
        "youtu.be",
    }:
        raise ClientError(f"Expected a YouTube URL, got: {value}")


def validate_base_url(value: str) -> str:
    normalized = value.rstrip("/")
    parsed = urllib.parse.urlparse(normalized)
    host = (parsed.hostname or "").lower()
    local = host in {"localhost", "127.0.0.1", "::1"}
    if parsed.scheme != "https" and not (local and parsed.scheme == "http"):
        raise ClientError("Base URL must use HTTPS (HTTP is allowed only for localhost).")
    if not host:
        raise ClientError("Base URL is missing a hostname.")
    return normalized


def read_dotenv_value(path: Path, key: str) -> str:
    """Read one literal dotenv value without executing the credential file."""
    try:
        lines = path.expanduser().read_text(encoding="utf-8").splitlines()
    except FileNotFoundError:
        return ""
    except (OSError, UnicodeDecodeError) as exc:
        raise ClientError(f"Could not read the credential file: {path.expanduser()}") from exc

    for raw_line in lines:
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        if line.startswith("export "):
            line = line[len("export ") :].lstrip()
        name, separator, value = line.partition("=")
        if not separator or name.strip() != key:
            continue
        value = value.strip()
        quote_pairs = {"'": "'", '"': '"', "‘": "’", "“": "”"}
        if value[:1] in quote_pairs:
            closing_quote = quote_pairs[value[0]]
            if len(value) < 2 or value[-1] != closing_quote:
                raise ClientError(f"{key} has unmatched quotes in the credential file.")
            value = value[1:-1]
        else:
            value = re.split(r"\s+#", value, maxsplit=1)[0].rstrip()
        return value
    return ""


def require_token() -> str:
    token = os.environ.get("MIADI_REVIEW_TOKEN", "")
    if not token:
        env_path = Path(
            os.environ.get("MIADI_REVIEW_ENV_FILE", str(DEFAULT_ENV_FILE))
        ).expanduser()
        token = read_dotenv_value(env_path, "MIADI_REVIEW_TOKEN")
    if not token:
        raise ClientError(
            "MIADI_REVIEW_TOKEN is not set and was not found in the credential file."
        )
    try:
        token.encode("ascii")
    except UnicodeEncodeError as exc:
        raise ClientError(
            "MIADI_REVIEW_TOKEN contains non-ASCII characters. Re-export it without smart quotes."
        ) from exc
    if token != token.strip():
        raise ClientError(
            "MIADI_REVIEW_TOKEN has leading or trailing whitespace. Re-export the exact token."
        )
    return token


def request_json(
    base_url: str,
    method: str,
    path: str,
    *,
    payload: dict[str, Any] | None = None,
    timeout: float = 120.0,
) -> Any:
    token = require_token()
    body = None
    headers = {
        "Accept": "application/json",
        "Authorization": f"Bearer {token}",
        "User-Agent": "miadi-review-skill/1.0",
    }
    if payload is not None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        headers["Content-Type"] = "application/json"

    request = urllib.request.Request(
        f"{base_url}{path}", data=body, headers=headers, method=method
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            raw = response.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        raw = exc.read().decode("utf-8", errors="replace")
        detail = raw[:500].strip()
        if exc.code == 401:
            raise ClientError(
                "Authentication failed (401). Refresh MIADI_REVIEW_TOKEN in the environment or credential file for this deployment."
            ) from exc
        suffix = f": {detail}" if detail else ""
        raise ClientError(f"Miadi Review API returned HTTP {exc.code}{suffix}") from exc
    except urllib.error.URLError as exc:
        raise ClientError(f"Could not reach Miadi Review API: {exc.reason}") from exc
    except (TimeoutError, socket.timeout) as exc:
        raise RequestTimeout(
            f"Miadi Review API timed out after {timeout:g} seconds. The server may still be processing the request."
        ) from exc

    if not raw:
        return None
    try:
        return json.loads(raw)
    except json.JSONDecodeError as exc:
        raise ClientError("Miadi Review API returned non-JSON content.") from exc


def dry_run_summary(
    path: Path,
    markdown: str,
    url: str,
    base_url: str,
    normalized_title: str | None = None,
) -> dict[str, Any]:
    return {
        "dry_run": True,
        "action": "import-markdown",
        "base_url": base_url,
        "file": str(path),
        "bytes": len(markdown.encode("utf-8")),
        "sha256": hashlib.sha256(markdown.encode("utf-8")).hexdigest(),
        "video_url": url,
        "request_fields": ["url", "markdown"],
        "heading_normalized": normalized_title is not None,
        "normalized_title": normalized_title,
        "network_request_sent": False,
    }


def verify_public_review_url(
    base_url: str,
    review_url: str,
    *,
    timeout: float,
    attempts: int = 5,
) -> None:
    base = urllib.parse.urlparse(base_url)
    target = urllib.parse.urlparse(review_url)
    if (target.scheme, target.netloc) != (base.scheme, base.netloc):
        raise ClientError("API returned a public review URL on an unexpected origin.")

    request = urllib.request.Request(
        review_url,
        headers={"Accept": "text/html", "User-Agent": "miadi-review-skill/1.0"},
        method="GET",
    )
    last_error: Exception | None = None
    for attempt in range(attempts):
        try:
            with urllib.request.urlopen(request, timeout=timeout) as response:
                if response.status == 200:
                    return
        except (urllib.error.HTTPError, urllib.error.URLError, TimeoutError) as exc:
            last_error = exc
        if attempt + 1 < attempts:
            time.sleep(1)
    raise ClientError(
        "The API created a record, but its public review URL is not available. Do not report this as a successful review."
    ) from last_error


def import_complete_review(
    base_url: str,
    url: str,
    markdown: str,
    *,
    timeout: float,
) -> dict[str, Any]:
    result = request_json(
        base_url,
        "POST",
        "/api/reviews/import",
        payload={"url": url, "markdown": markdown},
        timeout=timeout,
    )
    if not isinstance(result, dict):
        raise ClientError("Markdown import returned an unexpected response.")

    review_id = result.get("id")
    review_url = result.get("url")
    try:
        version = int(result.get("version", 0))
    except (TypeError, ValueError):
        version = 0
    if not review_id or not isinstance(review_url, str) or version < 1:
        raise ClientError("Markdown import returned an incomplete review.")

    verify_public_review_url(base_url, review_url, timeout=min(timeout, 30.0))
    verified = dict(result)
    verified["public_url_verified"] = True
    return verified


def create_complete_review(
    base_url: str,
    payload: dict[str, Any],
    *,
    timeout: float,
    attempts: int,
) -> dict[str, Any]:
    if not 1 <= attempts <= 3:
        raise ClientError("Create attempts must be between 1 and 3.")

    last_error: ClientError | None = None
    for attempt in range(attempts):
        try:
            result = request_json(
                base_url,
                "POST",
                "/api/reviews",
                payload=payload,
                timeout=timeout,
            )
        except RequestTimeout as exc:
            last_error = exc
            result = None

        if isinstance(result, dict):
            review_id = result.get("id")
            review_url = result.get("url")
            try:
                version = int(result.get("version", 0))
            except (TypeError, ValueError):
                version = 0
            if review_id and isinstance(review_url, str) and version >= 1:
                verify_public_review_url(
                    base_url, review_url, timeout=min(timeout, 30.0)
                )
                verified = dict(result)
                verified["public_url_verified"] = True
                return verified
            last_error = ClientError(
                "The API returned an incomplete review with no generated version."
            )

        if attempt + 1 < attempts:
            time.sleep(1)

    if last_error is not None:
        raise ClientError(
            f"Review creation did not complete after {attempts} attempt(s): {last_error}"
        ) from last_error
    raise ClientError("Review creation returned an unexpected response.")


def set_diver_ready(
    base_url: str,
    review_id: str,
    ready: bool,
    *,
    version: int | None,
    by: str | None,
    timeout: float,
) -> dict[str, Any]:
    """Mark a review ready (or no longer ready) for Deep Diver: PUT /api/reviews/<id>/diver.

    The review service records the version and who marked it, then calls the factory
    webhook, which queues a /deepdive brief for the Deep Diver owner (jgwill/Miadi#775).
    """
    if not REVIEW_ID_RE.fullmatch(review_id):
        raise ClientError("diver-ready requires a valid review UUID.")
    name = (by or "miadi-review client").strip()
    if not re.fullmatch(r"[^\W_][\w .'-]{0,39}", name):
        raise ClientError("--by must be a plain name: letters, digits, spaces, . _ ' -, at most 40.")
    payload: dict[str, Any] = {"ready": ready, "by": name}
    if version is not None:
        if version < 1:
            raise ClientError("--version must be a positive integer.")
        payload["version"] = version
    safe_id = urllib.parse.quote(review_id, safe="")
    return request_json(base_url, "PUT", f"/api/reviews/{safe_id}/diver", payload=payload, timeout=timeout)


def require_factory_secret() -> str:
    """The factory's webhook secret: the environment, then the one literal key in a credential file.

    MIADI_FACTORY_ENV_FILE names the file. Without it the client looks in the review credential
    file, then in $MIADI_SRC/.env, the file the factory itself loads on gaia. Never printed.
    """
    secret = os.environ.get("MIADI_FACTORY_WEBHOOK_SECRET", "")
    if not secret:
        named = os.environ.get("MIADI_FACTORY_ENV_FILE")
        candidates = [Path(named)] if named else [
            Path(os.environ.get("MIADI_REVIEW_ENV_FILE", str(DEFAULT_ENV_FILE))),
            *([Path(os.environ["MIADI_SRC"]) / ".env"] if os.environ.get("MIADI_SRC") else []),
        ]
        for candidate in candidates:
            secret = read_dotenv_value(candidate.expanduser(), "MIADI_FACTORY_WEBHOOK_SECRET")
            if secret:
                break
    if not secret:
        raise ClientError(
            "MIADI_FACTORY_WEBHOOK_SECRET is not set and was not found in a credential file (MIADI_FACTORY_ENV_FILE names one)."
        )
    return secret


def request_workflow(
    base_url: str,
    factory_url: str,
    review_id: str,
    kind: str,
    *,
    version: int | None,
    by: str | None,
    withdraw: bool,
    dry_run: bool,
    timeout: float,
) -> dict[str, Any]:
    """Ask the factory to start (or withdraw) the workflow of a review's kind (jgwill/Miadi#818).

    Sends review.workflow_requested, or review.workflow_withdrawn with --off, signed as the review
    service signs it, straight to POST <factory>/api/factory/review-workflow. Until the review
    service carries a kind, this is how an agent sends a review into its workflow. --dry-run asks
    the factory to verify it and answer the brief it would queue, writing nothing.
    """
    if not REVIEW_ID_RE.fullmatch(review_id):
        raise ClientError("workflow requires a valid review UUID.")
    if not REVIEW_KIND_RE.fullmatch(kind):
        raise ClientError("--kind must be a kebab-case review kind, such as ui-screenwalk.")
    name = (by or "miadi-review client").strip()
    if not re.fullmatch(r"[^\W_][\w .'-]{0,39}", name):
        raise ClientError("--by must be a plain name: letters, digits, spaces, . _ ' -, at most 40.")
    if version is not None and version < 1:
        raise ClientError("--version must be a positive integer.")
    secret = require_factory_secret()
    safe_id = urllib.parse.quote(review_id, safe="")
    try:
        with urllib.request.urlopen(f"{base_url}/review/{safe_id}/json", timeout=timeout) as response:
            public = json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        raise ClientError(f"The review's public JSON answered HTTP {exc.code}.") from exc
    except (urllib.error.URLError, TimeoutError, socket.timeout, json.JSONDecodeError) as exc:
        raise ClientError("Could not read the review's public JSON.") from exc
    latest = public.get("latest_version") if isinstance(public, dict) else None
    if not isinstance(latest, int) or latest < 1:
        raise ClientError("The review has no published version yet.")
    chosen = version or latest
    if chosen > latest:
        raise ClientError(f"The review's latest version is {latest}.")
    now = datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")
    review: dict[str, Any] = {"id": review_id.lower(), "version": chosen}
    if not withdraw:
        if isinstance(public.get("title"), str):
            review["title"] = public["title"]
        if isinstance(public.get("video_url"), str):
            review["video_url"] = public["video_url"]
    event = "review.workflow_withdrawn" if withdraw else "review.workflow_requested"
    body = json.dumps(
        {
            "event": event,
            "kind": kind,
            "review": review,
            "requested_by": {"kind": "agent", "name": name},
            "requested_at": now,
            "sent_at": now,
        },
        ensure_ascii=False,
    ).encode("utf-8")
    signature = hmac.new(secret.encode("utf-8"), body, hashlib.sha256).hexdigest()
    headers = {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "User-Agent": "miadi-review-skill/1.0",
        "x-miadi-event": event,
        "x-miadi-delivery": str(uuid.uuid4()),
        "x-miadi-signature": f"sha256={signature}",
    }
    if dry_run:
        headers["x-miadi-dry-run"] = "1"
    request = urllib.request.Request(
        f"{factory_url}/api/factory/review-workflow", data=body, headers=headers, method="POST"
    )
    try:
        with urllib.request.urlopen(request, timeout=timeout) as response:
            result = json.loads(response.read().decode("utf-8") or "{}")
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")[:500].strip()
        if exc.code == 401:
            raise ClientError(
                "The factory refused the signature (401): this MIADI_FACTORY_WEBHOOK_SECRET is not the factory's."
            ) from exc
        raise ClientError(f"The factory answered HTTP {exc.code}: {detail}") from exc
    except urllib.error.URLError as exc:
        raise ClientError(f"Could not reach the factory: {exc.reason}") from exc
    except (TimeoutError, socket.timeout) as exc:
        raise RequestTimeout(f"The factory did not answer within {timeout:g} seconds.") from exc
    except json.JSONDecodeError as exc:
        raise ClientError("The factory answered non-JSON content.") from exc
    return {"factory": factory_url, "event": event, **result}


def delete_review(
    base_url: str,
    review_id: str,
    confirmation: str,
    *,
    timeout: float,
) -> dict[str, Any]:
    if not REVIEW_ID_RE.fullmatch(review_id):
        raise ClientError("Delete requires a valid review UUID.")
    if confirmation != review_id:
        raise ClientError("Deletion confirmation must exactly match the review ID.")

    safe_id = urllib.parse.quote(review_id, safe="")
    result = request_json(
        base_url, "DELETE", f"/api/reviews/{safe_id}", timeout=timeout
    )
    if not isinstance(result, dict) or result.get("deleted") is not True:
        raise ClientError("Delete returned an unexpected response.")
    if result.get("id") != review_id:
        raise ClientError("Delete response ID did not match the requested review.")
    try:
        versions_deleted = int(result.get("versions_deleted", -1))
    except (TypeError, ValueError) as exc:
        raise ClientError("Delete response has an invalid version count.") from exc
    if versions_deleted < 0:
        raise ClientError("Delete response has an invalid version count.")
    deleted = dict(result)
    deleted["versions_deleted"] = versions_deleted
    return deleted


def list_all_reviews(
    base_url: str,
    *,
    page_size: int,
    timeout: float,
) -> list[dict[str, Any]]:
    if not 1 <= page_size <= 100:
        raise ClientError("Page size must be between 1 and 100.")

    by_id: dict[str, dict[str, Any]] = {}
    offset = 0
    while True:
        query = urllib.parse.urlencode({"limit": page_size, "offset": offset})
        listing = request_json(
            base_url, "GET", f"/api/reviews?{query}", timeout=timeout
        )
        if not isinstance(listing, dict) or not isinstance(listing.get("reviews"), list):
            raise ClientError("Review list response has an unexpected shape.")
        page = listing["reviews"]
        for review in page:
            if not isinstance(review, dict) or "id" not in review:
                raise ClientError("Review list contains an invalid item.")
            review_id = safe_cache_component(review["id"], "review id")
            by_id[review_id] = review
        if len(page) < page_size:
            break
        offset += len(page)
    return list(by_id.values())


def query_reviews(
    base_url: str,
    term: str,
    *,
    page_size: int,
    timeout: float,
) -> dict[str, Any]:
    needle = term.casefold().strip()
    if not needle:
        raise ClientError("Query term must not be empty.")
    fields = ("id", "title", "channel", "video_id", "video_url", "url")
    matches = []
    for review in list_all_reviews(base_url, page_size=page_size, timeout=timeout):
        haystack = "\n".join(str(review.get(field) or "") for field in fields)
        if needle in haystack.casefold():
            matches.append(review)
    return {"query": term, "count": len(matches), "reviews": matches}


def search_reviews(
    base_url: str,
    term: str,
    *,
    limit: int,
    timeout: float,
) -> dict[str, Any]:
    term = term.strip()
    if not term:
        raise ClientError("Search term must not be empty.")
    if not 1 <= limit <= 100:
        raise ClientError("Search requires --limit between 1 and 100.")
    query = urllib.parse.urlencode({"q": term, "limit": limit})
    return request_json(
        base_url, "GET", f"/api/reviews/search?{query}", timeout=timeout
    )


def transcript_path(review_id: str) -> str:
    if not REVIEW_ID_RE.fullmatch(review_id):
        raise ClientError("Transcript requires a valid review UUID.")
    return f"/api/reviews/{urllib.parse.quote(review_id, safe='')}/transcript"


def get_transcript(base_url: str, review_id: str, *, timeout: float) -> dict[str, Any]:
    """Read the transcript stored with a review; has_transcript is false when none is stored."""
    try:
        result = request_json(base_url, "GET", transcript_path(review_id), timeout=timeout)
    except ClientError as exc:
        if "HTTP 404" in str(exc) and "has_transcript" in str(exc):
            return {"id": review_id, "has_transcript": False}
        raise
    if not isinstance(result, dict):
        raise ClientError("Transcript response has an unexpected shape.")
    return result


def store_transcript(
    base_url: str,
    review_id: str,
    *,
    transcript: str | None,
    overwrite: bool,
    timeout: float,
) -> dict[str, Any]:
    """Store a supplied transcript, or have the service transcribe the video when none is supplied."""
    payload: dict[str, Any] = {}
    if transcript is not None:
        payload["transcript"] = transcript
    if overwrite:
        payload["overwrite"] = True
    result = request_json(
        base_url, "POST", transcript_path(review_id), payload=payload, timeout=timeout
    )
    if not isinstance(result, dict) or result.get("has_transcript") is not True:
        raise ClientError("Transcript response has an unexpected shape.")
    return result


# Heading stem (matched case-insensitively at the start of a ## or ### heading) and the step that adds it.
# Hand-written reviews name these sections loosely ("## Academics", "### related reviews and ..."),
# so a stem match is a sign, and the headings themselves are returned for reading.
ENRICHMENT_SECTIONS = {
    "academic_fields": ("academic", 2),
    "sources": ("sources", 2),
    "related_review": ("related review", 3),
    "internal_usage": ("internal usage", 3),
    "definitions": ("definitions", 3),
}
HEADING_RE = re.compile(r"^(#{2,3})\s+(.+?)\s*#*\s*$")


def review_status(base_url: str, review_id: str, *, timeout: float) -> dict[str, Any]:
    """One review's place in the three-step process, read from its latest version."""
    if not REVIEW_ID_RE.fullmatch(review_id):
        raise ClientError(f"Not a review UUID: {review_id}")
    detail = request_json(
        base_url,
        "GET",
        f"/api/reviews/{urllib.parse.quote(review_id, safe='')}",
        timeout=timeout,
    )
    if not isinstance(detail, dict) or not isinstance(detail.get("versions"), list):
        raise ClientError(f"Review {review_id} response has an unexpected shape.")
    versions = [v for v in detail["versions"] if isinstance(v, dict)]
    latest = max(versions, key=lambda v: int(v.get("version") or 0), default={})
    markdown = latest.get("markdown") if isinstance(latest.get("markdown"), str) else ""
    headings = [m for m in map(HEADING_RE.match, markdown.splitlines()) if m]
    stems = [m.group(2).casefold() for m in headings]
    sections = {
        name: any(stem.startswith(prefix) for stem in stems)
        for name, (prefix, _) in ENRICHMENT_SECTIONS.items()
    }
    missing_steps = sorted(
        {step for name, (_, step) in ENRICHMENT_SECTIONS.items() if not sections[name]}
    )
    latest_version = int(latest.get("version") or 0)
    if latest_version < 1:
        next_step = "incomplete: no generated version"
    elif missing_steps:
        next_step = (
            "step 2: miadi-review-academic-fields"
            if 2 in missing_steps
            else "step 3: miadi-review-internal-usage"
        )
    else:
        next_step = "enriched: revise only where the work calls for it"
    return {
        "id": review_id,
        "reference": f"miadi-review:{review_id}",
        "title": latest.get("title") or detail.get("title"),
        "url": detail.get("url"),
        "video_url": detail.get("video_url"),
        "latest_version": latest_version,
        "version_count": len(versions),
        "updated_at": detail.get("updated_at"),
        "has_transcript": bool(detail.get("has_transcript")),
        "transcript_source": detail.get("transcript_source"),
        "sections": sections,
        "headings": [m.group(2) for m in headings if m.group(1) == "##"],
        "next_step": next_step,
    }


def split_review_ids(values: list[str]) -> list[str]:
    ids: list[str] = []
    for value in values:
        for part in re.split(r"[,\s]+", value):
            part = part.strip()
            if part and part not in ids:
                ids.append(part)
    if not ids:
        raise ClientError("Give at least one review ID.")
    return ids


def safe_cache_component(value: Any, label: str) -> str:
    if value is None:
        raise ClientError(f"API returned an unsafe {label}; refusing to write cache files.")
    component = str(value)
    if not component or not SAFE_CACHE_COMPONENT_RE.fullmatch(component):
        raise ClientError(f"API returned an unsafe {label}; refusing to write cache files.")
    return component


def safe_filename_title(value: Any, max_length: int = 140) -> str:
    title = unicodedata.normalize("NFKD", str(value or "Untitled"))
    title = title.encode("ascii", "ignore").decode("ascii")
    title = re.sub(r"[^A-Za-z0-9]+", "_", title).strip("_")
    title = title[:max_length].rstrip("_")
    return title or "Untitled"


def cached_markdown_with_url(
    markdown: str, article_title: str, review_url: str
) -> str:
    link_title = str(article_title or "Online Review")
    link_title = link_title.replace("\\", "\\\\").replace("[", "\\[").replace("]", "\\]")
    normalized_markdown = markdown.replace("\r\n", "\n").replace("\r", "\n")
    return (
        f"{normalized_markdown.rstrip()}\n\n---\n\n## Online Review\n\n"
        f"[{link_title}]({review_url})\n"
    )


def clean_older_cached_versions(
    cache_dir: Path,
    review_id: str,
    latest_version: int,
    latest_destination: Path,
) -> list[str]:
    """Remove stale cache files for one review without touching unrelated files."""
    cleaned: list[str] = []
    version_pattern = re.compile(
        rf"^.+\.{re.escape(review_id)}\.v([0-9]+)\.md$"
    )
    for candidate in cache_dir.glob(f"*.{review_id}.v*.md"):
        match = version_pattern.fullmatch(candidate.name)
        if match and int(match.group(1)) < latest_version:
            candidate.unlink()
            cleaned.append(str(candidate.relative_to(cache_dir)))

    for candidate in cache_dir.glob(f"*.{review_id}.latest.md"):
        if candidate != latest_destination:
            candidate.unlink()
            cleaned.append(str(candidate.relative_to(cache_dir)))
    return sorted(cleaned)


def download_all_reviews(
    base_url: str,
    cache_dir: Path,
    *,
    page_size: int,
    timeout: float,
    all_versions: bool = False,
    clean_older_versions: bool = False,
) -> dict[str, Any]:
    if all_versions and clean_older_versions:
        raise ClientError(
            "--all-versions and --clean-older-versions cannot be used together."
        )

    cache_dir = cache_dir.expanduser()
    cache_dir.mkdir(parents=True, exist_ok=True)
    reviews = list_all_reviews(base_url, page_size=page_size, timeout=timeout)

    manifest_reviews: list[dict[str, Any]] = []
    markdown_file_count = 0
    pending_review_count = 0
    cleaned_markdown_files: list[str] = []

    for listing_item in reviews:
        review_id = safe_cache_component(listing_item["id"], "review id")
        detail = request_json(
            base_url,
            "GET",
            f"/api/reviews/{urllib.parse.quote(review_id, safe='')}",
            timeout=timeout,
        )
        if not isinstance(detail, dict) or not isinstance(detail.get("versions"), list):
            raise ClientError(f"Review {review_id} response has an unexpected shape.")

        full_review_url = detail.get("url") or urllib.parse.urljoin(
            f"{base_url}/", detail.get("review_url") or f"review/{review_id}"
        )
        base_origin = urllib.parse.urlparse(base_url)
        review_origin = urllib.parse.urlparse(full_review_url)
        if (review_origin.scheme, review_origin.netloc) != (
            base_origin.scheme,
            base_origin.netloc,
        ):
            raise ClientError(
                f"Review {review_id} returned a public URL on an unexpected origin."
            )

        files: list[str] = []
        versions = detail["versions"]
        for version in versions:
            if not isinstance(version, dict):
                raise ClientError(f"Review {review_id} contains an invalid version.")
        try:
            versions = sorted(versions, key=lambda item: int(item.get("version", 0)))
            latest_version = max(
                int(detail.get("latest_version") or 0),
                max((int(item.get("version", 0)) for item in versions), default=0),
            )
        except (TypeError, ValueError) as exc:
            raise ClientError(f"Review {review_id} contains an invalid version number.") from exc

        latest = versions[-1] if versions else None
        if latest and isinstance(latest.get("markdown"), str):
            article_title = (
                latest.get("title")
                or detail.get("title")
                or listing_item.get("title")
                or "Online Review"
            )
            filename_title = safe_filename_title(article_title)
            latest_destination = cache_dir / f"{filename_title}.{review_id}.latest.md"

            if clean_older_versions:
                cleaned_markdown_files.extend(
                    clean_older_cached_versions(
                        cache_dir, review_id, latest_version, latest_destination
                    )
                )

            latest_destination.write_text(
                cached_markdown_with_url(
                    latest["markdown"], article_title, full_review_url
                ),
                encoding="utf-8",
            )
            files.append(str(latest_destination.relative_to(cache_dir)))
            markdown_file_count += 1

            if all_versions:
                for version in versions:
                    markdown = version.get("markdown")
                    if not isinstance(markdown, str):
                        continue
                    version_number = safe_cache_component(
                        version.get("version"), "version"
                    )
                    version_title = (
                        version.get("title")
                        or detail.get("title")
                        or listing_item.get("title")
                        or "Online Review"
                    )
                    destination = cache_dir / (
                        f"{safe_filename_title(version_title)}.{review_id}.v{version_number}.md"
                    )
                    destination.write_text(
                        cached_markdown_with_url(
                            markdown, version_title, full_review_url
                        ),
                        encoding="utf-8",
                    )
                    files.append(str(destination.relative_to(cache_dir)))
                    markdown_file_count += 1

        if not files:
            pending_review_count += 1
        manifest_reviews.append(
            {
                "id": review_id,
                "title": detail.get("title") or listing_item.get("title"),
                "video_url": detail.get("video_url") or listing_item.get("video_url"),
                "url": detail.get("url") or listing_item.get("url"),
                "latest_version": latest_version,
                "created_at": detail.get("created_at"),
                "updated_at": detail.get("updated_at"),
                "markdown_files": files,
            }
        )

    manifest = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "base_url": base_url,
        "cache_dir": ".",
        "download_mode": "all-versions" if all_versions else "latest-only",
        "clean_older_versions": clean_older_versions,
        "cleaned_markdown_files": sorted(cleaned_markdown_files),
        "review_count": len(manifest_reviews),
        "markdown_file_count": markdown_file_count,
        "pending_review_count": pending_review_count,
        "reviews": manifest_reviews,
    }
    manifest_path = cache_dir / "manifest.json"
    manifest_path.write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False) + "\n", encoding="utf-8"
    )

    export_directory = cache_dir.resolve()
    result = dict(manifest)
    result.update(
        {
            "export_directory": str(export_directory),
            "cd_command": f"cd {shlex.quote(str(export_directory))}",
            "manifest_path": str(manifest_path.resolve()),
            "exported_markdown_files": [
                str((cache_dir / relative_path).resolve())
                for review in manifest_reviews
                for relative_path in review["markdown_files"]
            ],
        }
    )
    return result


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(description="Operate the Miadi Review service.")
    parser.add_argument(
        "--base-url",
        default=os.environ.get("MIADI_REVIEW_BASE_URL", DEFAULT_BASE_URL),
        help="Service base URL (default: deployed Miadi Review service).",
    )
    parser.add_argument(
        "--timeout",
        type=float,
        default=120.0,
        help="Network timeout in seconds (default: 120).",
    )
    subparsers = parser.add_subparsers(dest="command", required=True)

    import_parser = subparsers.add_parser(
        "import-markdown", help="Upload hand-written Markdown without AI generation."
    )
    import_parser.add_argument("file", help="Markdown path; @path syntax is accepted.")
    import_parser.add_argument("--url", help="Override the YouTube URL in the file.")
    import_parser.add_argument(
        "--dry-run", action="store_true", help="Validate without sending a request."
    )

    create_parser = subparsers.add_parser("create", help="Create an AI-generated review for a video.")
    create_parser.add_argument("url", help="YouTube video URL.")
    create_parser.add_argument(
        "--transcript-file", help="Optional UTF-8 transcript or Markdown source."
    )
    create_parser.add_argument(
        "--dry-run", action="store_true", help="Validate without sending a request."
    )
    create_parser.add_argument(
        "--attempts", type=int, default=2, help="Creation attempts after incomplete/time-out responses (default: 2)."
    )

    list_parser = subparsers.add_parser("list", help="List existing reviews.")
    list_parser.add_argument("--limit", type=int, default=20)
    list_parser.add_argument("--offset", type=int, default=0)

    query_parser = subparsers.add_parser(
        "query", help="Search reviews by ID, title, channel, or video URL."
    )
    query_parser.add_argument("term", help="Case-insensitive search term.")
    query_parser.add_argument("--page-size", type=int, default=50)

    search_parser = subparsers.add_parser(
        "search",
        help="Server-side search by keyword or review ID, including review text.",
    )
    search_parser.add_argument("term", help="Keyword or partial/full review UUID.")
    search_parser.add_argument("--limit", type=int, default=20)

    get_parser = subparsers.add_parser("get", help="Retrieve a review.")
    get_parser.add_argument("id", help="Review ID.")
    get_parser.add_argument("--version", type=int)

    version_parser = subparsers.add_parser(
        "add-version", help="Generate and append a new review version."
    )
    version_parser.add_argument("id", help="Review ID.")
    version_source = version_parser.add_mutually_exclusive_group()
    version_source.add_argument(
        "--transcript-file", help="Generate from this UTF-8 transcript instead of the video."
    )
    version_source.add_argument(
        "--stored-transcript",
        action="store_true",
        help="Generate from the transcript stored with the review.",
    )

    transcript_parser = subparsers.add_parser(
        "transcript",
        help="Read the transcript stored with a review, or store one.",
    )
    transcript_parser.add_argument("id", help="Review UUID.")
    transcript_source = transcript_parser.add_mutually_exclusive_group()
    transcript_source.add_argument(
        "--generate",
        action="store_true",
        help="Have the service transcribe the review's video with Gemini.",
    )
    transcript_source.add_argument(
        "--file", help="Store this UTF-8 transcript file as it is."
    )
    transcript_parser.add_argument(
        "--overwrite", action="store_true", help="Replace a transcript already stored."
    )
    transcript_parser.add_argument(
        "--out", help="Write the transcript text to this file and leave it out of the JSON."
    )

    status_parser = subparsers.add_parser(
        "status",
        help="Where each review stands: latest version, transcript, enrichment sections, next step.",
    )
    status_parser.add_argument(
        "ids", nargs="+", help="Review UUIDs, separated by spaces or commas."
    )

    diver_parser = subparsers.add_parser(
        "diver-ready",
        help="Mark a review ready for Deep Diver (the factory runs /deepdive on it), or --off to unmark it.",
    )
    diver_parser.add_argument("id", help="Review UUID.")
    diver_parser.add_argument("--version", type=int, help="The version that is ready (default: the latest).")
    diver_parser.add_argument("--by", help="Who marks it, a plain name the review will show (default: 'miadi-review client').")
    diver_parser.add_argument("--off", action="store_true", help="Unmark it. The factory removes the brief if it has not been delivered yet; a pass already delivered still runs.")

    workflow_parser = subparsers.add_parser(
        "workflow",
        help="Send a review into the factory workflow of its kind (GET <factory>/api/factory/review-workflow lists the kinds), or --off to withdraw it.",
    )
    workflow_parser.add_argument("id", help="Review UUID.")
    workflow_parser.add_argument("--kind", required=True, help="The review's kind, such as ui-screenwalk or deep-diver.")
    workflow_parser.add_argument("--version", type=int, help="The version to work from (default: the latest).")
    workflow_parser.add_argument("--by", help="Who asks, a plain name the brief will show (default: 'miadi-review client').")
    workflow_parser.add_argument("--off", action="store_true", help="Withdraw it. The factory removes the brief if it has not been delivered yet.")
    workflow_parser.add_argument("--dry-run", action="store_true", help="The factory verifies and answers the brief it would queue, and writes nothing.")
    workflow_parser.add_argument(
        "--factory-url",
        default=os.environ.get("MIADI_FACTORY_URL", DEFAULT_FACTORY_URL),
        help=f"The factory's base URL (default: MIADI_FACTORY_URL or {DEFAULT_FACTORY_URL}).",
    )

    delete_parser = subparsers.add_parser(
        "delete", help="Permanently delete a review and all of its versions."
    )
    delete_parser.add_argument("id", help="Review UUID.")
    delete_parser.add_argument(
        "--confirm",
        required=True,
        help="Exact review UUID, required as destructive-operation confirmation.",
    )

    download_parser = subparsers.add_parser(
        "download-all", help="Cache the latest version of every review as Markdown."
    )
    download_parser.add_argument(
        "cache_dir",
        nargs="?",
        default=str(DEFAULT_CACHE_DIR),
        help=f"Cache directory (default: {DEFAULT_CACHE_DIR}).",
    )
    download_parser.add_argument(
        "--page-size", type=int, default=50, help="List page size, 1-100 (default: 50)."
    )
    download_mode = download_parser.add_mutually_exclusive_group()
    download_mode.add_argument(
        "--all-versions",
        action="store_true",
        help="Also cache every numbered version as .vN.md.",
    )
    download_mode.add_argument(
        "--clean-older-versions",
        action="store_true",
        help="Remove older numbered cache files after writing each .latest.md file.",
    )

    return parser


def run(args: argparse.Namespace) -> Any:
    base_url = validate_base_url(args.base_url)
    if args.timeout <= 0:
        raise ClientError("Timeout must be greater than zero.")

    if args.command == "import-markdown":
        path, markdown = read_text_file(args.file)
        url = args.url or extract_youtube_url(markdown)
        validate_youtube_url(url)
        upload_markdown, normalized_title = normalize_import_markdown(markdown)
        if args.dry_run:
            return dry_run_summary(
                path,
                upload_markdown,
                url,
                base_url,
                normalized_title=normalized_title,
            )
        return import_complete_review(
            base_url,
            url,
            upload_markdown,
            timeout=args.timeout,
        )

    if args.command == "create":
        validate_youtube_url(args.url)
        payload: dict[str, Any] = {"url": args.url}
        transcript_metadata = None
        if args.transcript_file:
            path, transcript = read_text_file(args.transcript_file)
            payload["transcript"] = transcript
            transcript_metadata = {
                "file": str(path),
                "bytes": len(transcript.encode("utf-8")),
                "sha256": hashlib.sha256(transcript.encode("utf-8")).hexdigest(),
            }
        if args.dry_run:
            return {
                "dry_run": True,
                "action": "create",
                "base_url": base_url,
                "video_url": args.url,
                "transcript": transcript_metadata,
                "network_request_sent": False,
            }
        result = create_complete_review(
            base_url,
            payload,
            timeout=args.timeout,
            attempts=args.attempts,
        )
        if "transcript" in payload:
            # Keep the supplied transcript with the review; a transcript already stored is left as it is.
            try:
                stored = store_transcript(
                    base_url,
                    result["id"],
                    transcript=payload["transcript"],
                    overwrite=False,
                    timeout=args.timeout,
                )
                result["transcript_stored"] = True
                result["transcript_source"] = stored.get("transcript_source")
            except ClientError as exc:
                result["transcript_stored"] = False
                result["transcript_store_error"] = str(exc)
        return result

    if args.command == "status":
        ids = split_review_ids(args.ids)
        reviews = []
        for review_id in ids:
            try:
                reviews.append(review_status(base_url, review_id, timeout=args.timeout))
            except ClientError as exc:
                reviews.append({"id": review_id, "error": str(exc)})
        return {"count": len(reviews), "reviews": reviews}

    if args.command == "transcript":
        if args.generate or args.file:
            transcript = None
            if args.file:
                _, transcript = read_text_file(args.file)
            result = store_transcript(
                base_url,
                args.id,
                transcript=transcript,
                overwrite=args.overwrite,
                timeout=args.timeout,
            )
        else:
            result = get_transcript(base_url, args.id, timeout=args.timeout)
        if args.out and isinstance(result.get("transcript"), str):
            out = resolve_path(args.out)
            out.write_text(result.pop("transcript"), encoding="utf-8")
            result["transcript_file"] = str(out.resolve())
        return result

    if args.command == "list":
        if args.limit < 1 or args.offset < 0:
            raise ClientError("List requires --limit >= 1 and --offset >= 0.")
        query = urllib.parse.urlencode({"limit": args.limit, "offset": args.offset})
        return request_json(
            base_url, "GET", f"/api/reviews?{query}", timeout=args.timeout
        )

    if args.command == "query":
        return query_reviews(
            base_url,
            args.term,
            page_size=args.page_size,
            timeout=args.timeout,
        )

    if args.command == "search":
        return search_reviews(
            base_url, args.term, limit=args.limit, timeout=args.timeout
        )

    if args.command == "download-all":
        return download_all_reviews(
            base_url,
            resolve_path(args.cache_dir),
            page_size=args.page_size,
            timeout=args.timeout,
            all_versions=args.all_versions,
            clean_older_versions=args.clean_older_versions,
        )

    safe_id = urllib.parse.quote(args.id, safe="")
    if args.command == "get":
        suffix = ""
        if args.version is not None:
            if args.version < 1:
                raise ClientError("Version must be greater than zero.")
            suffix = "?" + urllib.parse.urlencode({"version": args.version})
        return request_json(
            base_url, "GET", f"/api/reviews/{safe_id}{suffix}", timeout=args.timeout
        )

    if args.command == "add-version":
        version_payload = None
        if args.transcript_file:
            _, transcript = read_text_file(args.transcript_file)
            version_payload = {"transcript": transcript}
        elif args.stored_transcript:
            stored = get_transcript(base_url, args.id, timeout=args.timeout)
            if not stored.get("has_transcript"):
                raise ClientError(
                    "The review has no stored transcript. Store one first with the transcript command."
                )
            version_payload = {"transcript": stored["transcript"]}
        return request_json(
            base_url,
            "POST",
            f"/api/reviews/{safe_id}/versions",
            payload=version_payload,
            timeout=args.timeout,
        )

    if args.command == "diver-ready":
        return set_diver_ready(
            base_url,
            args.id,
            not args.off,
            version=args.version,
            by=args.by,
            timeout=args.timeout,
        )

    if args.command == "workflow":
        return request_workflow(
            base_url,
            validate_base_url(args.factory_url),
            args.id,
            args.kind,
            version=args.version,
            by=args.by,
            withdraw=args.off,
            dry_run=args.dry_run,
            timeout=args.timeout,
        )

    if args.command == "delete":
        return delete_review(
            base_url,
            args.id,
            args.confirm,
            timeout=args.timeout,
        )

    raise ClientError(f"Unsupported command: {args.command}")


def main() -> int:
    parser = build_parser()
    try:
        result = run(parser.parse_args())
        print(json.dumps(result, indent=2, ensure_ascii=False))
        return 0
    except ClientError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    except KeyboardInterrupt:
        print("error: interrupted", file=sys.stderr)
        return 130


if __name__ == "__main__":
    raise SystemExit(main())
