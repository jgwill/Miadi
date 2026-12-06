"""Model providers for Miadi Factory agents.

``miadi.llm`` calls Claude through the Langfuse AI Gateway. The gateway holds the
Anthropic key, and every call becomes a trace in the Langfuse project of the
gateway key. See ``miadi.llm.gateway``.
"""

from .gateway import (
    ANTHROPIC_ROUTE,
    CONNECTION,
    DEFAULT_MAX_TOKENS,
    HOST_ENV,
    KEY_ENV,
    TRACE_DOMAIN,
    GatewayAnswer,
    GatewayConfig,
    GatewayConfigError,
    TraceContext,
    anthropic_client,
    async_anthropic_client,
    chat_model,
    create_message,
    gateway_model,
    list_models,
    trace_address,
)

__all__ = [
    "ANTHROPIC_ROUTE",
    "CONNECTION",
    "DEFAULT_MAX_TOKENS",
    "HOST_ENV",
    "KEY_ENV",
    "TRACE_DOMAIN",
    "GatewayAnswer",
    "GatewayConfig",
    "GatewayConfigError",
    "TraceContext",
    "anthropic_client",
    "async_anthropic_client",
    "chat_model",
    "create_message",
    "gateway_model",
    "list_models",
    "trace_address",
]
