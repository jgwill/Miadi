import { Suspense } from "react"
import { SearchCenter } from "@/components/search/search-center"

/**
 * /search — the Search Center: one box over the places the Factory keeps
 * things (research, the circles' memory, Miadi addresses, cluster, RedStone
 * and Lattice keys). The cluster field and the key lookups moved here from the
 * top bar. jgwill/Miadi#884
 */
export default function SearchPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-6">
      <h1 className="mb-1 text-2xl font-semibold tracking-tight">Search Center</h1>
      <p className="mb-6 text-sm text-muted-foreground">One place to look, by words, by voice, or by address.</p>
      <Suspense fallback={<p className="text-sm text-muted-foreground">Opening the Search Center…</p>}>
        <SearchCenter />
      </Suspense>
    </main>
  )
}
