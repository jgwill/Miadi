import { EditFilePage } from "./edit-page"

export const dynamic = "force-dynamic"
export const runtime = "nodejs"

type EditSearchParams = Promise<{
  p?: string | string[]
  path?: string | string[]
  mode?: string | string[]
}>

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function EditPage({ searchParams }: { searchParams: EditSearchParams }) {
  const params = await searchParams
  const requestedPath = firstParam(params.p) ?? firstParam(params.path)

  return <EditFilePage requestedPath={requestedPath} mode={firstParam(params.mode)} />
}
