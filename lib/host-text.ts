/**
 * What a person or an agent wrote in an episode, for a reader who is not signed in: a path or a
 * private address of the host is held back, and every other word and link stays as it was written.
 * The record on disk is not changed. The proof of an episode has its own cleaning, `proofWithoutHost`
 * in @miadi/inquiry-weave, which also takes out public links. Ref: jgwill/Miadi#1361.
 *
 * `scripts/ops/chronicle-visitor-read.mjs` refuses an answer that still holds one of these.
 */
const HOST_PATH = /(?:\bfile:\/\/|(?<![\w./-]))~?\/(?:srv|home|a|src|workspace|etc|usr|opt|tmp|var|mnt|media|root)\/(?:[\w.@+:/-]*[\w@/-])?/g
const EPISODE_IN_PATH = /\/(\d{4}-\d{2}-\d{2}-episode-[^/].*)$/
const PRIVATE_HOST = String.raw`(?:localhost|(?:[\w-]+\.)+ts\.net|127(?:\.\d{1,3}){3}|10(?:\.\d{1,3}){3}|192\.168(?:\.\d{1,3}){2}|172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])(?:\.\d{1,3}){2})`
const PRIVATE_ADDRESS = new RegExp(String.raw`(?:\b[a-z][a-z0-9+.-]*:\/\/)?(?<![\w.-])${PRIVATE_HOST}(?![\w-]|\.\d)(?::\d+)?(?:\/[^\s"'<>)\]]*)?`, "gi")

export function withoutHostPaths(text: string): string {
  return text
    .replace(PRIVATE_ADDRESS, "an address of the host")
    .replace(HOST_PATH, (path) => EPISODE_IN_PATH.exec(path)?.[1] ?? "a folder of the host")
}

/** The same value for this reader: whole for someone who may read the host's paths, cleaned for a visitor. */
export function forReader<T>(value: T, whole: boolean): T {
  if (whole) return value
  const clean = (item: unknown): unknown => {
    if (typeof item === "string") return withoutHostPaths(item)
    if (Array.isArray(item)) return item.map(clean)
    if (item && typeof item === "object" && Object.getPrototypeOf(item) === Object.prototype) {
      return Object.fromEntries(Object.entries(item).map(([key, inner]) => [key, clean(inner)]))
    }
    return item
  }
  return clean(value) as T
}
