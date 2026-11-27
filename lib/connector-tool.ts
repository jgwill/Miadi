/**
 * One call of a connector MCP tool as a person, server to server. A Miadi person token is accepted by the connector
 * as a Bearer token (`@miadi/connector` oauth.ts), with the read and contribute scopes and never the approve scope,
 * so the tool records the request with that person's name, as a ChatGPT conversation of theirs would, and a decision
 * stays a separate act. The connector's MCP endpoint is stateless: one JSON-RPC request, one JSON answer.
 *
 * Pure but for `fetch`, so it runs under `node --test` against a real connector. Ref: jgwill/Miadi#961.
 */

export const connectorUrl = (env: Record<string, string | undefined> = process.env): string => (env.MIADI_CONNECTOR_URL || "http://127.0.0.1:3337").replace(/\/$/, "")

export type ToolAnswer =
  | { ok: true; data: Record<string, unknown> }
  | { ok: false; status: 400 | 401 | 403 | 404 | 429 | 502 | 503; error: string; message: string }

const STATUS_OF: Record<string, 400 | 403 | 404 | 503> = {
  forbidden: 403,
  insufficient_scope: 403,
  not_found: 404,
  no_review: 404,
  invalid_request: 400,
  invalid_ref: 400,
  unavailable: 503,
}

function parse(text: string): Record<string, unknown> | null {
  try {
    const value = JSON.parse(text) as unknown
    return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : null
  } catch {
    return null
  }
}

export async function callConnectorTool(
  token: string,
  name: string,
  args: Record<string, unknown>,
  options: { url?: string; fetchImpl?: typeof fetch; timeoutMs?: number } = {},
): Promise<ToolAnswer> {
  let response: Response
  try {
    response = await (options.fetchImpl ?? fetch)(`${options.url ?? connectorUrl()}/mcp`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 60_000),
      cache: "no-store",
    })
  } catch (error) {
    return { ok: false, status: 502, error: "connector_unreachable", message: `The connector did not answer: ${error instanceof Error ? error.message : String(error)}. Nothing is known to be recorded.` }
  }
  if (response.status === 401) return { ok: false, status: 401, error: "sign_in", message: "The connector did not recognise your token. Sign in at /me again." }
  if (response.status === 403) return { ok: false, status: 403, error: "forbidden", message: "The connector refused this for your sign-in." }
  if (response.status === 429) return { ok: false, status: 429, error: "rate_limited", message: "Too many failed tries from this host. Try again in 15 minutes." }
  const body = parse(await response.text().catch(() => ""))
  if (response.status !== 200 || !body) return { ok: false, status: 502, error: "connector_refused", message: `The connector answered ${response.status}.` }
  const rpcError = body.error as { message?: string } | undefined
  if (rpcError) return { ok: false, status: 502, error: "connector_refused", message: rpcError.message ?? "The connector refused the call." }
  const result = body.result as { isError?: boolean; content?: Array<{ type?: string; text?: string }> } | undefined
  const said = result?.content?.find((c) => c.type === "text")?.text ?? ""
  const data = parse(said)
  if (result?.isError) {
    const error = typeof data?.error === "string" ? data.error : /input validation/i.test(said) ? "invalid_request" : "failed"
    const message = typeof data?.message === "string" ? data.message : said.slice(0, 600) || "The connector refused the call."
    return { ok: false, status: STATUS_OF[error] ?? 502, error, message }
  }
  if (!data) return { ok: false, status: 502, error: "connector_refused", message: "The connector's answer could not be read." }
  return { ok: true, data }
}
