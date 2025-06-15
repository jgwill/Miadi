"use client"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { MermaidRenderer } from "@/components/mermaid-renderer"

interface MarkdownContentProps {
  content: string
}

export function MarkdownContent({ content }: MarkdownContentProps) {
  // Custom components for ReactMarkdown
  const components = {
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || "")
      const language = match && match[1] ? match[1] : ""

      if (!inline && language === "mermaid") {
        return <MermaidRenderer chart={String(children).replace(/\n$/, "")} />
      }

      return !inline ? (
        <div className="bg-gray-900 text-gray-100 p-4 rounded-lg overflow-x-auto my-4">
          <code className={`language-${language} block whitespace-pre`} {...props}>
            {String(children).replace(/\n$/, "")}
          </code>
        </div>
      ) : (
        <code className="bg-gray-100 dark:bg-gray-800 px-1 py-0.5 rounded text-sm" {...props}>
          {children}
        </code>
      )
    },
    pre({ children, ...props }: any) {
      // Override the default pre element to prevent nesting issues
      return <div {...props}>{children}</div>
    },
  }

  // Update the component to support dark mode
  return (
    <div className="markdown-content prose prose-slate dark:prose-invert max-w-none">
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
        {content}
      </ReactMarkdown>
    </div>
  )
}
