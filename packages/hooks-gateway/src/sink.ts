// hooks-core HookSink that delivers envelopes to a gateway over HTTP.
//
// Local capture stays network-free (SPEC non-goal): this sink is opt-in,
// added alongside the file sinks by callers that run a gateway. The runtime
// fires sinks without awaiting, so results and errors surface through the
// optional callbacks instead of being silently dropped.

import { request as httpRequest } from "node:http";
import { request as httpsRequest } from "node:https";

import type { HookSink, SinkContext, HookEventEnvelope } from "@miadi/hooks-core";

import type { GatewayReceipt } from "./server";

export function postEnvelope(url: string, envelope: HookEventEnvelope): Promise<GatewayReceipt> {
  return new Promise((resolve, reject) => {
    const body = JSON.stringify(envelope);
    const target = new URL(url);
    const req = (target.protocol === "https:" ? httpsRequest : httpRequest)(
      target,
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "content-length": Buffer.byteLength(body)
        }
      },
      (response) => {
        const chunks: Buffer[] = [];
        response.on("data", (chunk: Buffer) => chunks.push(chunk));
        response.on("end", () => {
          const text = Buffer.concat(chunks).toString("utf8");
          try {
            const parsed = JSON.parse(text) as GatewayReceipt & { error?: string };
            if (response.statusCode && response.statusCode >= 400) {
              reject(new Error(`gateway ${response.statusCode}: ${parsed.error ?? text}`));
              return;
            }
            resolve(parsed);
          } catch {
            reject(new Error(`gateway returned non-JSON body: ${text}`));
          }
        });
      }
    );
    req.on("error", reject);
    req.end(body);
  });
}

export type HttpSinkOptions = {
  /** Called with the gateway receipt for every delivered envelope. */
  onReceipt?: (receipt: GatewayReceipt, context: SinkContext) => void;
  /** Called when delivery fails; failures are reported, never hidden. */
  onError?: (error: Error, context: SinkContext) => void;
};

export function httpSink(url: string, options: HttpSinkOptions = {}): HookSink {
  return {
    name: "gateway-http",
    async emit(context: SinkContext): Promise<void> {
      try {
        const receipt = await postEnvelope(url, context.envelope);
        options.onReceipt?.(receipt, context);
      } catch (error) {
        options.onError?.(error as Error, context);
      }
    }
  };
}
