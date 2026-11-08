/**
 * Narrative trace export: the observations a trace becomes, read back from an in-memory exporter.
 */

import { test } from 'node:test';
import assert from 'node:assert';
import { LangfuseSpanProcessor } from '@langfuse/otel';
import { setLangfuseTracerProvider } from '@langfuse/tracing';
import { BasicTracerProvider, InMemorySpanExporter } from '@opentelemetry/sdk-trace-base';
import { recordNarrativeTrace, useLangfuseProvider } from './langfuse-export.js';
import type { NarrativeTrace } from './tracer.js';

test('a narrative trace is written as one root observation with an event per tracer event', async () => {
  const exporter = new InMemorySpanExporter();
  const processor = new LangfuseSpanProcessor({ exporter, publicKey: 'pk-test', secretKey: 'sk-test' });
  const provider = new BasicTracerProvider({ spanProcessors: [processor] });
  useLangfuseProvider(provider);

  const trace: NarrativeTrace = {
    id: 'trace_test_1',
    sessionId: 'session-1',
    storyId: 'story-9',
    startTime: new Date('2026-10-28T10:00:00Z'),
    events: [
      { id: 'evt_1', type: 'narrative.beat.created', timestamp: new Date('2026-10-28T10:00:01Z'), data: { beatId: 'b1' }, glyph: '◇' },
      { id: 'evt_2', type: 'narrative.beat.analyzed', timestamp: new Date('2026-10-28T10:00:02Z'), data: { coherence: 0.8 }, parentId: 'evt_1' },
    ],
    perspectiveStates: [],
    beats: [],
    metadata: {},
  };

  const langfuseTraceId = recordNarrativeTrace(trace);
  await provider.forceFlush();
  const spans = exporter.getFinishedSpans();
  setLangfuseTracerProvider(null);
  await provider.shutdown();

  assert.equal(spans.length, 3, 'one root observation and one child per event');
  const root = spans.find((s) => s.name === 'narrative-story-9');
  assert.ok(root, 'the root is named after the story');
  assert.equal(root.spanContext().traceId, langfuseTraceId, 'the returned id is the trace the observations are filed under');
  assert.equal(root.attributes['langfuse.trace.name'], 'narrative-story-9');
  assert.equal(root.attributes['session.id'], 'session-1');
  assert.equal(JSON.parse(String(root.attributes['langfuse.trace.metadata.narrativeTraceId'])), 'trace_test_1', 'the Langfuse trace carries our trace id');

  const children = spans.filter((s) => s !== root);
  assert.deepEqual(children.map((s) => s.name).sort(), ['narrative.beat.analyzed', 'narrative.beat.created']);
  for (const child of children) assert.equal(child.spanContext().traceId, langfuseTraceId);
});
