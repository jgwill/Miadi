/**
 * /universes: the universes of this factory that this reader may open something
 * in (jgwill/Miadi#1264). The factory is where they meet, and being here opens
 * none of them. A universe that is not open to the reader is not counted, and
 * the page does not say that there are others.
 */

import { Card } from "@/app/chronicle/components/Card"
import { readerIsSignedIn } from "@/lib/chronicle-audience"
import { addressParts, universesOpenTo } from "@/lib/universes"
import { universePageRoute } from "@/app/chronicle/lib/dsl"
import { LINE, ROWS, UniversePage, count, whoReads } from "./components"
import { OpenRow } from "./rows"

export const dynamic = "force-dynamic"

export default async function UniversesPage() {
  const open = universesOpenTo({ signedIn: await readerIsSignedIn() })
  return (
    <UniversePage title="Universes">
      <p style={LINE}>Each universe has its own owner, its own series and its own readers. These are the ones open to you.</p>
      <Card title="Open to you">
        <div style={ROWS}>
          {open.map(({ universe, series, reads }) => (
            <OpenRow
              key={universe.name}
              href={universePageRoute(addressParts(universe))}
              about="universe"
              name={universe.title}
              note={`${count(series.length, "series", "series")}, ${whoReads(universe, reads)}`}
              label={`Open the universe ${universe.title}`}
            />
          ))}
        </div>
      </Card>
    </UniversePage>
  )
}
