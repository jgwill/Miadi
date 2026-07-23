// Small env-parsing guards. `Number(undefined|"" |"abc")` is NaN, and every
// downstream comparison (`len > NaN`, `setInterval(fn, NaN)`) then misbehaves —
// silently disabling a cap or spinning a 0ms poll loop. posNum refuses anything
// that is not a finite positive number and returns the trusted fallback instead.
export function posNum(raw: string | undefined | null, fallback: number): number {
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}
