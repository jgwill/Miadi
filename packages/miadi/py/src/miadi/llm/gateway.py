"""Claude through the Langfuse AI Gateway.

The gateway relays Anthropic Messages API calls to the Anthropic connection of a
Langfuse organization and records each call as a trace in the Langfuse project
the gateway key belongs to (https://langfuse.com/docs/gateway, public beta since
2026-11-04). A client changes two things only: the base URL (``<host>/anthropic``)
and the API key (a gateway key). Optional ``langfuse-*`` request headers name the
trace, its session, tags, environment and metadata.

Specification: rise://jgwill/Miadi/packages/miadi/rispecs/llm-gateway/llm-gateway.spec.md
TypeScript twin: jgwill/Miadi lib/llm-gateway.ts (same labels, model ids and trace address).
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from typing import (
    TYPE_CHECKING,
    Any,
    Dict,
    Iterable,
    List,
    Mapping,
    Optional,
    Tuple,
    Union,
)
from urllib.parse import quote

if TYPE_CHECKING:  # pragma: no cover
    from anthropic import Anthropic, AsyncAnthropic
    from anthropic.types import Message
    from langchain_anthropic import ChatAnthropic

HOST_ENV = "LANGFUSE_GATEWAY_HOST"
KEY_ENV = "LANGFUSE_GATEWAY_KEY"
ANTHROPIC_ROUTE = "/anthropic"

# The name of the provider connection at the gateway, which is the prefix of its model ids.
CONNECTION = "anthropic"

# The domain of the Langfuse project the gateway records into (Engineering).
TRACE_DOMAIN = "eng"

# The gateway drops a header value over 1 KiB, and percent-encoding can triple a character.
MAX_LABEL = 200

# A non-streaming request stays under the Anthropic SDK's 10-minute guard up to
# about 21k output tokens. 16000 leaves room for a chapter of prose.
DEFAULT_MAX_TOKENS = 16000


class GatewayConfigError(RuntimeError):
    """The gateway host or key is missing. The message names the variable, never its value."""


@dataclass(frozen=True)
class GatewayConfig:
    """Where the gateway is and the key that opens it."""

    host: str
    key: str = field(repr=False)

    @classmethod
    def from_env(cls, env: Optional[Mapping[str, str]] = None) -> "GatewayConfig":
        """Read ``LANGFUSE_GATEWAY_HOST`` and ``LANGFUSE_GATEWAY_KEY``."""
        env = os.environ if env is None else env
        missing = [name for name in (HOST_ENV, KEY_ENV) if not env.get(name)]
        if missing:
            raise GatewayConfigError(
                "Langfuse AI Gateway is not configured: set " + " and ".join(missing)
            )
        return cls(host=env[HOST_ENV], key=env[KEY_ENV])

    @property
    def anthropic_base_url(self) -> str:
        """Base URL for the Anthropic SDK, without ``/v1``: the SDK appends ``/v1/messages``."""
        return self.host.rstrip("/") + ANTHROPIC_ROUTE


TagsInput = Union[str, Iterable[str], None]


def _label(value: Any) -> str:
    """The gateway percent-decodes header values, which keeps commas and non-ASCII text safe.

    Same encoding as JavaScript's encodeURIComponent.
    """
    return quote(str(value)[:MAX_LABEL], safe="-_.!~*'()")


def _clean_tags(tags: TagsInput) -> Tuple[str, ...]:
    """A string is a comma-separated list. Tags are trimmed, empty ones dropped, duplicates removed."""
    if tags is None:
        return ()
    items = tags.split(",") if isinstance(tags, str) else list(tags)
    out: List[str] = []
    for tag in items:
        tag = tag.strip()
        if tag and tag not in out:
            out.append(tag)
    return tuple(out)


def _metadata_header(metadata: Mapping[str, Any]) -> str:
    pairs = []
    for key, value in metadata.items():
        key = str(key)
        if ":" in key or "," in key or not key:
            raise ValueError(
                f"A metadata key cannot be empty or hold ':' or ',': {key!r}"
            )
        # The gateway splits pairs at commas and each pair at its first colon.
        pairs.append(f"{key}:{_label(value)}")
    return ",".join(pairs)


@dataclass(frozen=True)
class TraceContext:
    """What the gateway writes on the trace of each call. Every field is optional.

    ``user_id`` is used only with service account keys: a user key always records its owner.
    """

    trace_name: Optional[str] = None
    session_id: Optional[str] = None
    user_id: Optional[str] = None
    environment: Optional[str] = None
    tags: TagsInput = ()
    metadata: Mapping[str, Any] = field(default_factory=dict)

    def headers(self) -> Dict[str, str]:
        """The ``langfuse-*`` request headers for this context."""
        out: Dict[str, str] = {}
        if self.trace_name:
            out["langfuse-trace-name"] = _label(self.trace_name)
        if self.session_id:
            out["langfuse-session-id"] = _label(self.session_id)
        if self.user_id:
            out["langfuse-user-id"] = _label(self.user_id)
        if self.environment:
            out["langfuse-environment"] = _label(self.environment)
        tags = _clean_tags(self.tags)
        if tags:
            out["langfuse-tags"] = ",".join(_label(tag) for tag in tags)
        if self.metadata:
            out["langfuse-metadata"] = _metadata_header(self.metadata)
        return out


def gateway_model(model: str) -> str:
    """A gateway model id is ``<connection>:<model>``. A bare Claude id gets the ``anthropic`` connection."""
    return model if ":" in model else f"{CONNECTION}:{model}"


def trace_address(trace_id: str) -> str:
    """The factory's address of a trace the gateway recorded."""
    return f"miadi-tracing:{TRACE_DOMAIN}/trace/{trace_id}"


@dataclass(frozen=True)
class GatewayAnswer:
    """A Messages API answer and the trace the gateway recorded for it.

    ``trace_id`` comes from the ``langfuse-trace-id`` response header. Recording is best
    effort, so it can be None.
    """

    message: "Message"
    trace_id: Optional[str]

    @property
    def trace_address(self) -> Optional[str]:
        return trace_address(self.trace_id) if self.trace_id else None


def _headers(
    trace: Optional[TraceContext], extra: Optional[Mapping[str, str]]
) -> Dict[str, str]:
    headers = trace.headers() if trace else {}
    headers.update(extra or {})
    return headers


def _require(module: str, extra: str) -> None:
    raise ImportError(f"{module} is not installed: pip install 'miadi[{extra}]'")


def anthropic_client(
    config: Optional[GatewayConfig] = None,
    trace: Optional[TraceContext] = None,
    **client_kwargs: Any,
) -> "Anthropic":
    """An ``anthropic.Anthropic`` client whose calls go through the gateway.

    ``client_kwargs`` go to the client (``timeout``, ``max_retries``, ``default_headers``...).
    Headers given in ``default_headers`` win over those of ``trace``.
    """
    try:
        from anthropic import Anthropic
    except ImportError:
        _require("anthropic", "llm")
    config = config or GatewayConfig.from_env()
    headers = _headers(trace, client_kwargs.pop("default_headers", None))
    return Anthropic(
        base_url=config.anthropic_base_url,
        api_key=config.key,
        default_headers=headers,
        **client_kwargs,
    )


def async_anthropic_client(
    config: Optional[GatewayConfig] = None,
    trace: Optional[TraceContext] = None,
    **client_kwargs: Any,
) -> "AsyncAnthropic":
    """The async twin of :func:`anthropic_client`."""
    try:
        from anthropic import AsyncAnthropic
    except ImportError:
        _require("anthropic", "llm")
    config = config or GatewayConfig.from_env()
    headers = _headers(trace, client_kwargs.pop("default_headers", None))
    return AsyncAnthropic(
        base_url=config.anthropic_base_url,
        api_key=config.key,
        default_headers=headers,
        **client_kwargs,
    )


def chat_model(
    model: str,
    config: Optional[GatewayConfig] = None,
    trace: Optional[TraceContext] = None,
    **model_kwargs: Any,
) -> "ChatAnthropic":
    """A LangChain chat model (``langchain_anthropic.ChatAnthropic``) whose calls go through the gateway.

    ``model`` is a Claude model ID (``claude-haiku-5-5``, sent as ``anthropic:claude-haiku-5-5``)
    or a gateway ID with its connection. ``max_tokens`` defaults to 16000. The trace id of a
    LangChain call is not returned: read it in Langfuse by session or trace name.
    """
    try:
        from langchain_anthropic import ChatAnthropic
    except ImportError:
        _require("langchain_anthropic", "langchain")
    config = config or GatewayConfig.from_env()
    headers = _headers(trace, model_kwargs.pop("default_headers", None))
    model_kwargs.setdefault("max_tokens", DEFAULT_MAX_TOKENS)
    return ChatAnthropic(
        model=gateway_model(model),
        anthropic_api_url=config.anthropic_base_url,
        api_key=config.key,
        default_headers=headers,
        **model_kwargs,
    )


def create_message(
    trace: Optional[TraceContext] = None,
    config: Optional[GatewayConfig] = None,
    client: Optional["Anthropic"] = None,
    **params: Any,
) -> GatewayAnswer:
    """Send one Messages request through the gateway and return the answer with its trace id.

    ``params`` are those of ``client.messages.create`` (``model``, ``max_tokens``,
    ``messages``...). ``model`` goes through :func:`gateway_model`. ``trace`` is sent as
    per-request headers, so one client can serve many traces.
    """
    client = client or anthropic_client(config)
    params["model"] = gateway_model(params["model"])
    extra_headers = dict(params.pop("extra_headers", None) or {})
    if trace:
        extra_headers = {**trace.headers(), **extra_headers}
    raw = client.messages.with_raw_response.create(
        extra_headers=extra_headers, **params
    )
    return GatewayAnswer(
        message=raw.parse(), trace_id=raw.headers.get("langfuse-trace-id")
    )


def list_models(config: Optional[GatewayConfig] = None) -> List[str]:
    """The model IDs the gateway key can call, as ``<connection>:<model>``."""
    client = anthropic_client(config)
    return [m.id for m in client.models.list()]
