# llm-gateway · specification

System and drawings: none yet (see `STATUS.md`). Capability: Python access to Claude through the
Langfuse AI Gateway, package `miadi`, module `miadi.llm`.

## Desired outcome

A Python caller writes

```python
from miadi.llm import TraceContext, create_message

answer = create_message(
    trace=TraceContext(trace_name="chapter-draft", session_id="story-42", tags="storytelling,draft"),
    model="claude-haiku-5-5",
    max_tokens=2048,
    messages=[{"role": "user", "content": "..."}],
)
answer.message        # the Anthropic Message
answer.trace_address  # miadi-tracing:eng/trace/<id>
```

and the call is a trace in WinterSolstice / Engineering named `chapter-draft`, in session
`story-42`, tagged `storytelling` and `draft`.

## Current reality

See `01-reverse-engineer.md`. Phase 1 of this spec is built (`STATUS.md`).

## Creative Advancement Scenarios

**Creative Advancement Scenario**: An agent checks the gateway from a shell

**User Intent**: know that this host can reach Claude through the gateway and where the trace landed
**Current Reality**: the two variables are exported, `miadi[llm]` is installed
**Natural Progression Steps**:
  1. `python -m miadi.llm models` lists the model ids the key can call
  2. `python -m miadi.llm ping` sends one short message to `claude-haiku-5-5`
  3. The command prints the answer, the token counts, the session id and the trace address
**Achieved Outcome**: the agent cites `miadi-tracing:eng/trace/<id>` in its report
**Supporting Features**: `list_models`, `create_message`, `trace_address`

**Creative Advancement Scenario**: A storyteller moves one role of the story graph onto Claude

**User Intent**: draft chapters with Claude and read each call in Langfuse
**Current Reality**: `storytelling[gateway]` installed, the two variables in `.env` or the shell
**Natural Progression Steps**:
  1. The role's model is set to `langfuse-gateway://claude-haiku-5-5?session_id=story-42`
  2. `get_llm_from_uri` returns a `ChatAnthropic` pointed at `<host>/anthropic` with the labels as headers
  3. Each `invoke` is a generation in Langfuse, session `story-42`, trace name `storytelling`
**Achieved Outcome**: the story's calls are grouped and costed in one Langfuse session
**Supporting Features**: `chat_model`, the `langfuse-gateway` URI scheme

## Module `miadi.llm` (prose code)

### GatewayConfig
- `host` and `key`, read by `GatewayConfig.from_env()` from `LANGFUSE_GATEWAY_HOST` and
  `LANGFUSE_GATEWAY_KEY`. A missing variable raises `GatewayConfigError` naming the variable, never a
  value. The key never appears in `repr`.
- `anthropic_base_url` is the host without its trailing slashes, plus `/anthropic`.

### TraceContext
- Optional `trace_name`, `session_id`, `user_id`, `environment`, `tags`, `metadata`.
- `headers()` gives the `langfuse-*` headers of the fields that are set, nothing else.
- Every value is cut to 200 characters and percent-encoded as JavaScript's `encodeURIComponent` does.
- `tags` is a list or a comma-separated string. Tags are trimmed, empty ones dropped, duplicates
  removed, order kept.
- `metadata` keys cannot be empty or hold `:` or `,` (`ValueError`).

### Functions
- `gateway_model(model)`: a model id without `:` gets the `anthropic:` connection prefix.
- `trace_address(trace_id)`: `miadi-tracing:eng/trace/<trace_id>`.
- `anthropic_client(config=None, trace=None, **client_kwargs)` and `async_anthropic_client(...)`: an
  Anthropic SDK client on the gateway. The trace headers become default headers. Headers passed in
  `default_headers` win over the trace's.
- `create_message(trace=None, config=None, client=None, **params)`: one Messages request. The model
  goes through `gateway_model`, the trace is sent as per-request headers, and the answer is a
  `GatewayAnswer(message, trace_id)`, `trace_id` read from the `langfuse-trace-id` response header
  (None when the gateway did not record one).
- `chat_model(model, config=None, trace=None, **model_kwargs)`: a `langchain_anthropic.ChatAnthropic`
  on the gateway. `max_tokens` defaults to 16000, under the Anthropic SDK's guard for non-streaming
  requests. A LangChain call does not return its trace id. Read it in Langfuse by session.
- `list_models(config=None)`: the ids the key can call.
- `python -m miadi.llm models | ping`: the two checks above, from a shell.

### Dependencies
- The module imports nothing beyond the standard library until a function needs the SDK.
- `miadi[llm]` adds `anthropic>=2`. `miadi[langchain]` adds `anthropic>=2` and `langchain-anthropic>=1.7`.

## storytelling: the `langfuse-gateway` URI scheme

`langfuse-gateway://<model-id>[?max_tokens=N&temperature=T&session_id=S&trace_name=N&tags=a,b&environment=E]`

- `<model-id>` is the URI's netloc and path, so `anthropic:claude-haiku-5-5` is read whole. The scheme
  is resolved before storytelling reads `.port`, which would fail on the colon.
- Trace name defaults to `storytelling`. The tag `storytelling` is always first. Other query keys raise
  `ValueError`.
- The scheme needs `storytelling[gateway]`. Without it, `ImportError` names the extra.

## Parity with the TypeScript twin

Decision: **TypeScript first, Python parity**, with three intentional divergences.

| | TypeScript `lib/llm-gateway.ts` | Python `miadi.llm` | why |
|---|---|---|---|
| labels, 200-char cap, encoding | yes | same | |
| `anthropic:` prefix, `miadi-tracing:eng/trace/<id>` | yes | same | |
| gateway unset | falls back to Anthropic direct with the caller's key | raises `GatewayConfigError` | a Python caller names the gateway (`create_message`, `langfuse-gateway://`), so a missing variable is an error, not a silent change of route |
| `environment`, `user_id` | not sent | sent when set | both are gateway headers. Python callers outside the web app need them |
| LangChain model | none | `chat_model` | storytelling's graph is LangChain. It returns no trace id |

## Integration proposals (phase 1 choice)

How consumers, `storytelling` first, depend on the provider. Phase 1 shipped `O1`.

### O1 · Provider in the `miadi` umbrella, consumers use an extra (shipped)
`miadi.llm` lives in `packages/miadi/py`. `storytelling[gateway]` requires `miadi[langchain]>=0.2.0`.
Cost: installing the extra also installs `miadi`'s required dependencies, `miadi-webweave` (with
`playwright`) and `ironsilk`, which the gateway does not use.

### O2 · A leaf distribution, `miadi-llm`
The same module published alone with only `anthropic` (and `langchain-anthropic` as an extra).
`miadi` depends on it, `storytelling[gateway]` depends on it. The import path can stay `miadi.llm`
only if `miadi` becomes a namespace package. Otherwise it becomes `miadi_llm`.
Cost: one more package to version and publish.

### O3 · Each consumer holds its own adapter, the spec is the shared contract
`storytelling` carries about 40 lines that build `ChatAnthropic` with the headers. No dependency
on `miadi`. Cost: three implementations (TypeScript, `miadi.llm`, storytelling) kept in step by hand.

Recommendation: keep `O1` until a consumer cannot accept `playwright` in its environment, then
move to `O2`. `O3` only if `storytelling` must stay free of any Miadi package.
