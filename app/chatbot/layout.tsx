import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Chatbots") }

export default function ChatbotLayout({ children }: { children: React.ReactNode }) {
  return children
}
