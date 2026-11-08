import type { Metadata } from "next"
import { pageTitle } from "@/lib/page-title"

export const metadata: Metadata = { title: pageTitle("Chatbot") }

export default function ChatbotUuidLayout({ children }: { children: React.ReactNode }) {
  return children
}
