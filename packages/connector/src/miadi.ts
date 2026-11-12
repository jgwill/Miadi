/**
 * Calls to the Miadi app (:3335), made as the signed-in person: their Miadi
 * person token goes in the Authorization header, so Miadi applies the same
 * permissions it applies to them anywhere else.
 */
export class MiadiError extends Error {
  constructor(
    readonly status: number,
    readonly path: string,
    readonly body: unknown,
  ) {
    super(`Miadi answered ${status} for ${path}`);
  }
}

export class MiadiClient {
  constructor(
    readonly baseUrl: string,
    private readonly fetchImpl: typeof fetch = fetch,
    /** MIADI_CONNECTOR_KEY: tells Miadi the call comes from its connector, which a seat's reads need (jgwill/Miadi#976). */
    private readonly connectorKey?: string,
  ) {}

  async request<T = any>(token: string, method: string, path: string, body?: unknown, timeoutMs = 30_000): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(`${this.baseUrl}${path}`, {
        method,
        headers: {
          accept: "application/json",
          authorization: `Bearer ${token}`,
          ...(this.connectorKey ? { "x-miadi-connector-key": this.connectorKey } : {}),
          ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new MiadiError(0, path, { error: "unavailable", message: error instanceof Error ? error.message : String(error) });
    }
    const text = await res.text();
    let parsed: unknown = text;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      /* keep text */
    }
    if (!res.ok) throw new MiadiError(res.status, path, parsed);
    return parsed as T;
  }

  get<T = any>(token: string, path: string): Promise<T> {
    return this.request<T>(token, "GET", path);
  }

  post<T = any>(token: string, path: string, body: unknown): Promise<T> {
    return this.request<T>(token, "POST", path, body);
  }
}
