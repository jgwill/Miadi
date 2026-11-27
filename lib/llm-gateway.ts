/**
 * One Anthropic call from the factory, through the LLM gateway when it is configured.
 *
 * With LANGFUSE_GATEWAY_KEY and LANGFUSE_GATEWAY_HOST set, the call goes to the gateway, which holds
 * the provider credential and records a trace in the organization's ingestion project (Engineering).
 * With either one unset, the call goes straight to Anthropic with the caller's own key, as before, so
 * unsetting one variable is the way back.
 *
 * What the trace holds is set for the whole organization in the gateway's settings (Usage records no
 * prompt or output). A request cannot change it.
 */
import Anthropic from "@anthropic-ai/sdk"

/** The name of the provider credential at the gateway, which is the prefix of its model ids. */
const CREDENTIAL = "anthropic"

/** The domain of the project the gateway records into. */
const TRACE_DOMAIN = "eng"

/** The gateway drops a header value over 1 KiB, and encoding can triple a character. */
const MAX_LABEL = 200

/** What a model call is, for the person reading its trace. */
export interface GatewayLabels {
  /** The trace's name, such as `ncp-studio-turn`. */
  name: string
  /** Groups the traces of one conversation. It is the session's id at the provider. */
  sessionId?: string
  tags?: string[]
  metadata?: Record<string, string>
}

export interface GatewayAnswer {
  message: Anthropic.Message
  /** The trace the gateway recorded, or null for a direct call. Recording is best effort. */
  traceId: string | null
}

function gateway(env: NodeJS.ProcessEnv = process.env): { host: string; key: string } | null {
  const host = env.LANGFUSE_GATEWAY_HOST?.trim().replace(/\/+$/, "")
  const key = env.LANGFUSE_GATEWAY_KEY?.trim()
  return host && key ? { host, key } : null
}

/** The gateway percent-decodes header values, which keeps commas and non-ASCII text safe. */
function label(value: string): string {
  return encodeURIComponent(value.slice(0, MAX_LABEL))
}

export function gatewayHeaders(labels: GatewayLabels): Record<string, string> {
  const headers: Record<string, string> = { "langfuse-trace-name": label(labels.name) }
  if (labels.sessionId) headers["langfuse-session-id"] = label(labels.sessionId)
  if (labels.tags?.length) headers["langfuse-tags"] = labels.tags.map(label).join(",")
  const metadata = Object.entries(labels.metadata ?? {})
  if (metadata.length) headers["langfuse-metadata"] = metadata.map(([key, value]) => `${key}:${label(value)}`).join(",")
  return headers
}

/** A gateway model id is `<credential>:<model>`. */
export function gatewayModel(model: string): string {
  return model.includes(":") ? model : `${CREDENTIAL}:${model}`
}

/** The factory's address of a trace the gateway recorded. */
export function gatewayTraceAddress(traceId: string): string {
  return `miadi-tracing:${TRACE_DOMAIN}/trace/${traceId}`
}

/** Send one Messages request. `apiKey` is used only when the gateway is not configured. */
export async function createMessage(
  apiKey: string | undefined,
  params: Anthropic.MessageCreateParamsNonStreaming,
  labels: GatewayLabels,
): Promise<GatewayAnswer> {
  const through = gateway()
  if (!through) {
    return { message: await new Anthropic({ apiKey }).messages.create(params), traceId: null }
  }
  // SDK 1.x sends an API key as `Authorization: Bearer`. The gateway has received its key in `X-Api-Key`
  // until now, so it still gets it there and nowhere else (jgwill/Miadi#1108). Once the gateway is known to
  // read `Authorization`, these two headers can go.
  const client = new Anthropic({
    apiKey: through.key,
    baseURL: `${through.host}/anthropic`,
    defaultHeaders: { "X-Api-Key": through.key, Authorization: null },
  })
  const { data, response } = await client.messages
    .create({ ...params, model: gatewayModel(params.model) }, { headers: gatewayHeaders(labels) })
    .withResponse()
  return { message: data, traceId: response.headers.get("langfuse-trace-id") }
}
