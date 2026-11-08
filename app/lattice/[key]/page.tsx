import { redirect } from "next/navigation"

/**
 * Redirect from singular /lattice/[key] to canonical /lattices/[key].
 * Preserves backward compatibility for existing bookmarks and links.
 */
export default async function LatticeRedirect({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params
  redirect(`/lattices/${encodeURIComponent(key)}`)
}
