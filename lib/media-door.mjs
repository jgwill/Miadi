/**
 * The factory's media door (packages/media-door) answers under /media on the app's own host, on every front
 * the app is served from, so a browser's sign-in cookie reaches it without being widened (jgwill/Miadi#1218).
 * MIADI_MEDIA_DOOR_INTERNAL_URL names where the door listens; empty string turns the rewrite off.
 */
export function mediaDoorRewrites(env = process.env) {
  const door = env.MIADI_MEDIA_DOOR_INTERNAL_URL ?? 'http://127.0.0.1:3371'
  if (!door) return []
  return [{ source: '/media/:path*', destination: `${door.replace(/\/+$/, '')}/media/:path*` }]
}
