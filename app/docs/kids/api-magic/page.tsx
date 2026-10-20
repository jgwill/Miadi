import type { Metadata } from "next"
import ApiMagicClientPage from "./ApiMagicClientPage"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = {
  title: pageTitle("API Magic"),
  description: "Learn about APIs in a fun, kid-friendly way!",
}

export default function ApiMagicPage() {
  return <ApiMagicClientPage />
}
