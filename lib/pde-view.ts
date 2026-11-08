/**
 * PDE view-side display helpers shared by the dashboard and detail pages.
 * The response contracts live in `lib/pde-types.ts` (PdeListResponse, PdeDetailResponse).
 */

/** `2026-06-10-episode-044-teaching-...` → `episode-044`. Falls back to the stripped input. */
export function shortEpisode(episode: string): string {
  const stripped = episode.replace(/^\d{4}-\d{2}-\d{2}-/, "")
  const m = stripped.match(/^(episode-\d+)/)
  return m ? m[1] : stripped
}

export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "—"
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / (1024 * 1024)).toFixed(1)} MB`
}
