/**
 * A radix-2 Cooley–Tukey FFT, written out longhand.
 *
 * There is no npm FFT here on purpose. This package builds with `tsc` and no
 * bundler, and a hand-written radix-2 is smaller than the argument about which
 * package to trust — every call site in `audio.ts` transforms a power-of-two
 * length, so radix-2 covers 100 % of the usage without a mixed-radix fallback
 * nobody would ever exercise.
 *
 * The names and semantics follow `numpy.fft`, because the measurements in
 * `audio.ts` are a port of a numpy program and must return the same numbers:
 *
 *   · `rfft(x, n)`   zero-pads or truncates `x` to `n` and returns `n/2 + 1`
 *                    complex bins, exactly like `np.fft.rfft`.
 *   · `irfft(X, n)`  inverts it, returning `n` real samples. Like numpy, the
 *                    imaginary parts of the DC and Nyquist bins are IGNORED —
 *                    a real signal's spectrum is real at both, and numpy's
 *                    complex-to-real transform discards whatever is there.
 *   · `rfftfreq`     computes `k * (1 / (n * d))`, not `k / (n * d)`. The two
 *                    can differ by an ulp, and a band mask in `audio.ts` is
 *                    half-open — `>= lo & < hi` — so an ulp at a bin edge is
 *                    the difference between counting a bin and dropping it.
 */

export interface Spectrum {
  /** Real parts, one per bin. */
  re: Float64Array
  /** Imaginary parts, one per bin. */
  im: Float64Array
}

const TWIDDLES = new Map<number, { cos: Float64Array; sin: Float64Array }>()

/** `e^(-2πik/n)` for `k = 0 … n/2`, cached per size. */
function twiddles(n: number): { cos: Float64Array; sin: Float64Array } {
  const hit = TWIDDLES.get(n)
  if (hit) return hit
  const half = n >> 1
  const cos = new Float64Array(half + 1)
  const sin = new Float64Array(half + 1)
  for (let k = 0; k <= half; k += 1) {
    const angle = (-2 * Math.PI * k) / n
    cos[k] = Math.cos(angle)
    sin[k] = Math.sin(angle)
  }
  // Pin the cardinal angles. `Math.sin(-Math.PI)` is -1.22e-16 and
  // `Math.cos(-Math.PI/2)` is 6.12e-17; left alone they smear a spurious
  // imaginary part onto bins that are real by construction.
  cos[0] = 1
  sin[0] = 0
  if (half >= 1) {
    cos[half] = -1
    sin[half] = 0
  }
  if (n % 4 === 0) {
    cos[n >> 2] = 0
    sin[n >> 2] = -1
  }
  const table = { cos, sin }
  TWIDDLES.set(n, table)
  return table
}

/**
 * Reusable half-size work buffers for `irfft`, one per transform length.
 *
 * Every index is written before it is read on each call, so the reuse is
 * invisible — but it does make `irfft` non-reentrant, which costs nothing
 * because it takes no callback and cannot be re-entered.
 */
const WORK = new Map<number, { re: Float64Array; im: Float64Array }>()

function work(n: number): { re: Float64Array; im: Float64Array } {
  const hit = WORK.get(n)
  if (hit) return hit
  const made = { re: new Float64Array(n), im: new Float64Array(n) }
  WORK.set(n, made)
  return made
}

function assertPow2(n: number, what: string): void {
  if (!Number.isInteger(n) || n < 1 || (n & (n - 1)) !== 0) {
    throw new RangeError(`${what} must be a positive power of two, got ${n}`)
  }
}

/**
 * In-place complex FFT. `inverse` conjugates the twiddles and divides by `n`,
 * so `fft(re, im, true)` is the exact inverse of `fft(re, im)`.
 */
export function fft(re: Float64Array, im: Float64Array, inverse = false): void {
  const n = re.length
  assertPow2(n, "fft length")
  if (im.length !== n) throw new RangeError("re and im must be the same length")
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      let t = re[i]
      re[i] = re[j]
      re[j] = t
      t = im[i]
      im[i] = im[j]
      im[j] = t
    }
  }
  const { cos, sin } = twiddles(n)
  for (let len = 2; len <= n; len <<= 1) {
    const half = len >> 1
    const step = n / len
    for (let base = 0; base < n; base += len) {
      for (let k = 0; k < half; k += 1) {
        const t = k * step
        const wr = cos[t]
        const wi = inverse ? -sin[t] : sin[t]
        const a = base + k
        const b = a + half
        const xr = re[b] * wr - im[b] * wi
        const xi = re[b] * wi + im[b] * wr
        re[b] = re[a] - xr
        im[b] = im[a] - xi
        re[a] = re[a] + xr
        im[a] = im[a] + xi
      }
    }
  }
  if (inverse) {
    for (let i = 0; i < n; i += 1) {
      re[i] /= n
      im[i] /= n
    }
  }
}

/**
 * Real-input FFT: `n/2 + 1` bins from `n` real samples, `n` a power of two.
 *
 * Packs the real signal into a half-length complex transform and untangles it,
 * so the cost is one `n/2` FFT rather than one `n` FFT. `out` may be supplied
 * to transform without allocating — its arrays must hold `n/2 + 1` values.
 */
export function rfft(x: ArrayLike<number>, n?: number, out?: Spectrum): Spectrum {
  const size = n ?? x.length
  assertPow2(size, "rfft length")
  const half = size >> 1
  const re = out?.re ?? new Float64Array(half + 1)
  const im = out?.im ?? new Float64Array(half + 1)
  if (re.length < half + 1 || im.length < half + 1) {
    throw new RangeError(`rfft output needs ${half + 1} bins`)
  }
  const avail = Math.min(x.length, size)
  if (size === 1) {
    re[0] = avail > 0 ? x[0] : 0
    im[0] = 0
    return { re, im }
  }
  // z[j] = x[2j] + i·x[2j+1]
  const zr = re.subarray(0, half)
  const zi = im.subarray(0, half)
  for (let j = 0; j < half; j += 1) {
    const a = 2 * j
    zr[j] = a < avail ? x[a] : 0
    zi[j] = a + 1 < avail ? x[a + 1] : 0
  }
  fft(zr, zi, false)
  const { cos, sin } = twiddles(size)
  const z0r = zr[0]
  const z0i = zi[0]
  // Fe[k] = (Z[k] + conj(Z[-k]))/2, Fo[k] = (Z[k] - conj(Z[-k]))/(2i),
  // X[k] = Fe[k] + W^k·Fo[k]. Bins k and half-k are produced together
  // because they read each other, and `zr`/`zi` alias the output.
  for (let k = 1; k <= half >> 1; k += 1) {
    const j = half - k
    const ar = zr[k]
    const ai = zi[k]
    const br = zr[j]
    const bi = zi[j]
    const ek = 0.5 * (ar + br)
    const eki = 0.5 * (ai - bi)
    const ok = 0.5 * (ai + bi)
    const oki = -0.5 * (ar - br)
    re[k] = ek + ok * cos[k] - oki * sin[k]
    im[k] = eki + ok * sin[k] + oki * cos[k]
    if (j !== k) {
      // the mirrored bin: swap the roles of Z[k] and Z[half-k]
      const ej = 0.5 * (br + ar)
      const eji = 0.5 * (bi - ai)
      const oj = 0.5 * (bi + ai)
      const oji = -0.5 * (br - ar)
      re[j] = ej + oj * cos[j] - oji * sin[j]
      im[j] = eji + oj * sin[j] + oji * cos[j]
    }
  }
  // DC and Nyquist fall out of Z[0] alone, and are real by construction.
  re[0] = z0r + z0i
  im[0] = 0
  re[half] = z0r - z0i
  im[half] = 0
  return { re, im }
}

/**
 * Inverse real FFT: `n` real samples from `n/2 + 1` bins, `n` a power of two.
 *
 * The imaginary parts of bin 0 and bin `n/2` are ignored, matching numpy.
 */
export function irfft(spec: Spectrum, n?: number, out?: Float64Array): Float64Array {
  const size = n ?? (spec.re.length - 1) * 2
  assertPow2(size, "irfft length")
  const half = size >> 1
  const res = out ?? new Float64Array(size)
  if (res.length < size) throw new RangeError(`irfft output needs ${size} samples`)
  const bins = Math.min(spec.re.length, spec.im.length)
  const xr = (k: number): number => (k < bins ? spec.re[k] : 0)
  const xi = (k: number): number => (k === 0 || k === half || k >= bins ? 0 : spec.im[k])
  if (size === 1) {
    res[0] = xr(0)
    return res
  }
  const { re: zr, im: zi } = work(half)
  const { cos, sin } = twiddles(size)
  for (let k = 0; k < half; k += 1) {
    const j = half - k
    const ar = xr(k)
    const ai = xi(k)
    const br = xr(j)
    const bi = xi(j)
    const fer = 0.5 * (ar + br)
    const fei = 0.5 * (ai - bi)
    const gr = 0.5 * (ar - br)
    const gi = 0.5 * (ai + bi)
    // Fo[k] = G·conj(W^k)
    const for_ = gr * cos[k] + gi * sin[k]
    const foi = gi * cos[k] - gr * sin[k]
    zr[k] = fer - foi
    zi[k] = fei + for_
  }
  fft(zr, zi, true)
  for (let j = 0; j < half; j += 1) {
    res[2 * j] = zr[j]
    res[2 * j + 1] = zi[j]
  }
  return res
}

/** Bin centre frequencies for `rfft`, as `np.fft.rfftfreq(n, d)`. */
export function rfftfreq(n: number, d = 1.0): Float64Array {
  if (!Number.isInteger(n) || n < 1) throw new RangeError(`rfftfreq needs n >= 1, got ${n}`)
  const val = 1.0 / (n * d)
  const out = new Float64Array((n >> 1) + 1)
  for (let k = 0; k < out.length; k += 1) out[k] = k * val
  return out
}
