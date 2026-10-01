import { accessDoor } from "@/components/community/access-door"
import { ViewFilePage } from "../viewer"
import { VIEW_PERMISSION } from "../viewer-access"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type ViewPathParams = Promise<{
  path: string[]
}>

export default async function ViewPathPage({ params }: { params: ViewPathParams }) {
  // The roots hold this private checkout and home scratchpads (jgwill/Miadi#712).
  const door = await accessDoor({ permission: VIEW_PERMISSION }, "The file viewer reads this host's working folders.")
  if (door) return door

  const { path } = await params
  const requestedPath = `/${path.join("/")}`

  return <ViewFilePage requestedPath={requestedPath} />
}
