import type { Metadata } from "next"
import fs from "fs"
import path from "path"
import { MarkdownContent } from "@/app/components/markdown-content"

export const metadata: Metadata = {
  title: "Tushell CLI for Kids | Magic Garden",
  description: "Learn about the magical Tushell CLI in a fun, kid-friendly way!",
}

export default async function TushellCLIForKidsPage() {
  // Read the markdown content
  const markdownPath = path.join(process.cwd(), "app/docs/kids/TushellCLI_for_Kids.md")
  const markdownContent = fs.readFileSync(markdownPath, "utf8")

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="max-w-4xl mx-auto bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="bg-gradient-to-r from-green-400 to-green-600 p-6">
          <h1 className="text-3xl md:text-4xl font-bold text-white drop-shadow-md flex items-center gap-3">
            <span className="text-2xl">🌱</span> Tushell CLI for Kids
          </h1>
        </div>
        <div className="p-6 md:p-8">
          <div className="prose prose-lg max-w-none">
            <MarkdownContent content={markdownContent} />
          </div>
        </div>
      </div>
    </div>
  )
}
