# 01 · Reverse-engineer: what exists on 2026-11-30

## The TypeScript twin: `jgwill/Miadi` `lib/llm-gateway.ts` (commit a6970422)

The factory's Next.js routes (`app/api/ava/chat`, `app/api/ncp/desk/*`, `app/ncp/lib/agent-turn.ts`)
send their Anthropic calls through `createMessage(apiKey, params, labels)`:

- With `LANGFUSE_GATEWAY_KEY` and `LANGFUSE_GATEWAY_HOST` set, the Anthropic SDK client gets
  `baseURL = <host>/anthropic` and the gateway key as its API key. With either unset, the call goes
  straight to Anthropic with the caller's own key.
- Labels become `langfuse-trace-name`, `langfuse-session-id`, `langfuse-tags` and `langfuse-metadata`
  headers. Every value is cut to 200 characters and percent-encoded (`encodeURIComponent`): the
  gateway percent-decodes header values and drops a value over 1 KiB.
- A bare model id gets the connection prefix: `claude-haiku-5-5` is sent as `anthropic:claude-haiku-5-5`.
- The answer carries `traceId` from the `langfuse-trace-id` response header, addressed as
  `miadi-tracing:eng/trace/<id>`.

What people rely on in it: one switch (two variables) moves every call onto the gateway, the trace
names say what the call was for, and the trace id comes back with the answer.

## The gateway's contract (Langfuse AI Gateway, public beta since 2026-11-04)

- Anthropic route: `<host>/anthropic/v1/messages`; the SDK's base URL is `<host>/anthropic` without
  `/v1`. Auth is `x-api-key: <gateway key>` (a Bearer token with the same value is also accepted).
- `GET <host>/anthropic/v1/models` lists what the key can call. On 2026-11-30 the key labelled
  `#jgwill-storytelling-2611290925-langfuse-gateway` lists 15 ids, all on the `anthropic` connection,
  from `anthropic:claude-haiku-4-5-20251001` to `anthropic:claude-fable-5-2`.
- Optional request headers: `langfuse-user-id` (service account keys only), `langfuse-session-id`,
  `langfuse-environment`, `langfuse-tags`, `langfuse-metadata` (`key:value` pairs), `langfuse-trace-name`.
- The ingestion mode (`FULL` or `USAGE`) is an organization setting. A request cannot change it.
- The gateway does not convert API formats: Claude goes through the Anthropic route only.

## storytelling's provider layer (`jgwill/storytelling` `storytelling/llm_providers.py`)

`get_llm_from_uri(uri)` returns a LangChain `BaseChatModel` per scheme: `ollama://`, `google://`,
`openrouter://`. The generation graph reads `llm.invoke(prompt).content` as a string at eight sites
in `graph.py`. PyPI held `storytelling` 0.2.21. The repository said 1.0.0, never published.

## What the probes showed (2026-11-30, host gaia)

| probe | result |
|---|---|
| Anthropic SDK 2.14.0, `claude-haiku-5-5`, through the gateway | answered, one `text` block |
| `langchain-anthropic` 1.7.13 `ChatAnthropic`, same route | answered, `.content` is a `str` |
| Langfuse `GET /api/public/v2/observations` filtered by session | each call is one `GENERATION` named `anthropic.messages` in project `cmkgjoccm032ead07e60y4vcl`, model `claude-haiku-5-5`, with cost |
| `langfuse-trace-id` response header | equals the `traceId` Langfuse stores |
| `google://gemini-2.5-flash` | 404: no longer available to new users |
| `google://gemini-3.8-flash` | answers, but `.content` is a list of blocks, not a `str` |
| Langfuse `GET /api/public/traces` | 410 Gone: Langfuse Cloud removed the v1 read endpoints on 2026-11-16 |
