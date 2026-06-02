import { ViewFilePage } from "../viewer"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type ViewPathParams = Promise<{
  path: string[]
}>

export default async function ViewPathPage({ params }: { params: ViewPathParams }) {
  const { path } = await params
  const requestedPath = `/${path.join("/")}`

  return <ViewFilePage requestedPath={requestedPath} />
}
