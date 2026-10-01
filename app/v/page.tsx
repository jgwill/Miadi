import { accessDoor } from "@/components/community/access-door"
import { ViewFilePage } from "./viewer"
import { VIEW_PERMISSION } from "./viewer-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type ViewSearchParams = Promise<{
  p?: string | string[]
  path?: string | string[]
}>

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function ViewPage({ searchParams }: { searchParams: ViewSearchParams }) {
  // The roots hold this private checkout and home scratchpads (jgwill/Miadi#712).
  const door = await accessDoor({ permission: VIEW_PERMISSION }, "The file viewer reads this host's working folders.")
  if (door) return door

  const params = await searchParams
  const requestedPath = firstParam(params.p) ?? firstParam(params.path)

  return <ViewFilePage requestedPath={requestedPath} />
}
