import type { Metadata } from "next"
import ApiMagicClientPage from "./ApiMagicClientPage"

export const metadata: Metadata = {
  title: "API Magic for Kids | Magic Garden",
  description: "Learn about APIs in a fun, kid-friendly way!",
}

export default function ApiMagicPage() {
  return <ApiMagicClientPage />
}
