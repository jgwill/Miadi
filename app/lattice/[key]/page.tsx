import { redirect } from "next/navigation"

/**
 * Redirect from singular /lattice/[key] to canonical /lattices/[key].
 * Preserves backward compatibility for existing bookmarks and links.
 */
export default function LatticeRedirect({ params }: { params: { key: string } }) {
  redirect(`/lattices/${encodeURIComponent(params.key)}`)
}
