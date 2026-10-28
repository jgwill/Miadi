/**
 * Langfuse export for the narrative tracer, on the Langfuse v6 SDK.
 *
 * A narrative trace becomes OpenTelemetry observations: one root observation
 * carries the trace's input and output, and every tracer event is a child event.
 * Langfuse v4 takes traces through OpenTelemetry only; the legacy `langfuse` v3
 * client posted to the ingestion API, which Langfuse Cloud ends on 2026-11-16.
 */

import { LangfuseSpanProcessor } from '@langfuse/otel';
import { propagateAttributes, setLangfuseTracerProvider, startObservation } from '@langfuse/tracing';
import { context } from '@opentelemetry/api';
import { AsyncLocalStorageContextManager } from '@opentelemetry/context-async-hooks';
import { BasicTracerProvider } from '@opentelemetry/sdk-trace-base';
import type { NarrativeTrace } from './tracer.js';

export interface LangfuseExportConfig {
  publicKey: string;
  secretKey: string;
  baseUrl?: string;
}

export interface LangfuseExporter {
  /** Writes the trace and flushes it; resolves to the Langfuse trace id. */
  export(trace: NarrativeTrace): Promise<string>;
  shutdown(): Promise<void>;
}

/**
 * Writes one narrative trace through the tracer provider set for the process.
 * Returns the OpenTelemetry trace id Langfuse files the observations under.
 */
export function recordNarrativeTrace(trace: NarrativeTrace): string {
  const name = `narrative-${trace.storyId || trace.sessionId}`;
  let langfuseTraceId = '';
  propagateAttributes({ traceName: name, sessionId: trace.sessionId, metadata: { source: 'miadi-code', narrativeTraceId: trace.id } }, () => {
    const root = startObservation(
      name,
      {
        input: { sessionId: trace.sessionId, storyId: trace.storyId },
        output: {
          perspectiveStates: trace.perspectiveStates.length,
          beats: trace.beats.map((b) => ({ id: b.id, function: b.narrativeFunction })),
        },
        metadata: {
          ...trace.metadata,
          storyId: trace.storyId,
          beatsCount: trace.beats.length,
          eventsCount: trace.events.length,
        },
      },
      { startTime: trace.startTime },
    );
    langfuseTraceId = root.otelSpan.spanContext().traceId;
    for (const event of trace.events) {
      startObservation(
        event.type,
        { metadata: { glyph: event.glyph, parentId: event.parentId, ...event.data } },
        { asType: 'event', startTime: event.timestamp, parentSpanContext: root.otelSpan.spanContext() },
      );
    }
    root.end();
  });
  return langfuseTraceId;
}

/**
 * Makes a provider the process's Langfuse tracer. Propagated attributes (trace name, session,
 * metadata) reach a span through the OpenTelemetry context, which needs a context manager;
 * NodeSDK registers one, and a bare provider does not.
 */
export function useLangfuseProvider(provider: BasicTracerProvider): void {
  context.setGlobalContextManager(new AsyncLocalStorageContextManager().enable());
  setLangfuseTracerProvider(provider);
}

/** Sets up the Langfuse span processor and the process-wide tracer provider it feeds. */
export async function createLangfuseExporter(config: LangfuseExportConfig): Promise<LangfuseExporter> {
  const processor = new LangfuseSpanProcessor({ publicKey: config.publicKey, secretKey: config.secretKey, baseUrl: config.baseUrl });
  const provider = new BasicTracerProvider({ spanProcessors: [processor] });
  useLangfuseProvider(provider);
  return {
    async export(trace) {
      const langfuseTraceId = recordNarrativeTrace(trace);
      await processor.forceFlush();
      return langfuseTraceId;
    },
    async shutdown() {
      await provider.shutdown();
    },
  };
}
