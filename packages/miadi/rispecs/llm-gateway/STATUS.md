# STATUS · llm-gateway

As of 2026-11-30.

## Built

- `miadi.llm` (`packages/miadi/py/src/miadi/llm/`): `GatewayConfig`, `TraceContext`, `gateway_model`,
  `trace_address`, `anthropic_client`, `async_anthropic_client`, `create_message`, `chat_model`,
  `list_models`, and `python -m miadi.llm models | ping`. Unit tests in `packages/miadi/py/tests/`.
- `storytelling`: the `langfuse-gateway://` scheme and the `gateway` extra.
- Live: `claude-haiku-5-5` answered through the gateway from the SDK, from `ChatAnthropic` and from
  `storytelling`'s `get_llm_from_uri`. Each call is a generation in project `cmkgjoccm032ead07e60y4vcl`.
  The `langfuse-trace-id` header matched the stored trace (`e89531abbe368bd25ba2e5a2d6d7977a`).

## Not yet

- Drawings (`llm-gateway.sysdf.json` and members). The stateloom MCP server did not connect in the
  session that wrote this spec.
- Streaming through `create_message`. Callers can stream with `anthropic_client()` today, without the
  trace id.
- The OpenAI route of the gateway (`/openai/v1`).
- The choice between `O1`, `O2` and `O3` (`llm-gateway.spec.md`).
