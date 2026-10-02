import { ViewFilePage } from "./viewer"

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
  const params = await searchParams
  const requestedPath = firstParam(params.p) ?? firstParam(params.path)

  return <ViewFilePage requestedPath={requestedPath} />
}
