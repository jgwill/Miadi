import KeyNavigationComponentsPageClient from "./KeyNavigationComponentsPageClient"
import { pageTitle } from "@/lib/page-title"

export const metadata = {
  title: pageTitle("Key Nav"),
  description: "Documentation for the key navigation components in the Narrative Group Database",
}

export default function KeyNavigationComponentsPage() {
  return <KeyNavigationComponentsPageClient />
}
