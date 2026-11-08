/**
 * Stub for @/lib/tracer in route tests. The real tracer calls CJS `require`
 * inside a file node's syntax detection classifies as ESM, so it cannot load
 * under `node --experimental-transform-types`; tests only need trace() to be
 * callable and silent.
 */
export function trace(_label, _data) {}
