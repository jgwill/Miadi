import { EditFilePage } from "../edit-page"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type EditPathParams = Promise<{
  path: string[]
}>

type EditSearchParams = Promise<{
  mode?: string | string[]
}>

export default async function EditPathPage({
  params,
  searchParams,
}: {
  params: EditPathParams
  searchParams: EditSearchParams
}) {
  const { path } = await params
  const { mode } = await searchParams
  const requestedPath = `/${path.join("/")}`

  return <EditFilePage requestedPath={requestedPath} mode={Array.isArray(mode) ? mode[0] : mode} />
}
