import { StorytellingInterface } from "@/components/storytelling/storytelling-interface"
import { pageTitle } from "@/lib/page-title"

export default function StorytellingPage() {
  return <StorytellingInterface />
}

export const metadata = {
  title: pageTitle("Storytelling"),
  description: "AI-assisted narrative generation with ceremonial alignment"
}
