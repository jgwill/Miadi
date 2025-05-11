"use client"
import ReactMarkdown from "react-markdown"
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter"
import { vscDarkPlus } from "react-syntax-highlighter/dist/cjs/styles/prism"
import yaml from "js-yaml"
import remarkGfm from "remark-gfm"
import { MermaidRenderer } from "./mermaid-renderer"

interface ContentRendererProps {
  content: any // Changed from string to any to handle different types
}

export function ContentRenderer({ content }: ContentRendererProps) {
  // Extract value field from JSON objects if present
  const processContent = (content: any): any => {
    // Check if content is an object with a "value" field that looks like markdown
    if (
      typeof content === "object" &&
      content !== null &&
      typeof content.value === "string" &&
      (content.value.includes("\n") || content.value.includes("#") || content.value.includes("-"))
    ) {
      return content.value
    }
    return content
  }

  // Process the content to extract value field if needed
  const processedContent = processContent(content)

  // Convert content to string if it's not already
  const stringifyContent = (content: any): string => {
    if (typeof content === "string") {
      return content
    }

    // If it's an object or array, stringify it
    if (typeof content === "object" && content !== null) {
      try {
        return JSON.stringify(content, null, 2)
      } catch (e) {
        console.error("Error stringifying content:", e)
        return String(content)
      }
    }

    // For other types, convert to string
    return String(content)
  }

  const contentString = stringifyContent(processedContent)

  // Try to detect content type
  const detectContentType = (content: string): "json" | "yaml" | "markdown" => {
    // Check if it starts with a common markdown indicator
    if (
      content.startsWith("#") ||
      content.includes("##") ||
      content.includes("**") ||
      content.includes("- ") ||
      content.includes("1. ") ||
      (content.includes("|") && content.includes("|-")) || // Table indicator
      content.includes("```") // Code block indicator
    ) {
      return "markdown"
    }

    // Try parsing as JSON
    try {
      JSON.parse(content)
      return "json"
    } catch (e) {
      // Not JSON, try YAML
      try {
        yaml.load(content)
        return "yaml"
      } catch (e) {
        // Default to markdown
        return "markdown"
      }
    }
  }

  const contentType = detectContentType(contentString)

  // Format JSON or YAML for display
  const formatContent = (content: string, type: "json" | "yaml" | "markdown") => {
    if (type === "json") {
      try {
        return JSON.stringify(JSON.parse(content), null, 2)
      } catch (e) {
        return content
      }
    }
    return content
  }

  const formattedContent = formatContent(contentString, contentType)

  // Custom components for ReactMarkdown
  const components = {
    code({ node, inline, className, children, ...props }: any) {
      const match = /language-(\w+)/.exec(className || "")
      const language = match && match[1] ? match[1] : ""

      if (!inline && language === "mermaid") {
        return <MermaidRenderer chart={String(children).replace(/\n$/, "")} />
      }

      return !inline ? (
        <SyntaxHighlighter language={language || "text"} style={vscDarkPlus} PreTag="div" {...props}>
          {String(children).replace(/\n$/, "")}
        </SyntaxHighlighter>
      ) : (
        <code className={className} {...props}>
          {children}
        </code>
      )
    },
  }

  // Render based on content type
  if (contentType === "json") {
    return (
      <div className="w-full">
        <SyntaxHighlighter language="json" style={vscDarkPlus} className="rounded-md">
          {formattedContent}
        </SyntaxHighlighter>
      </div>
    )
  } else if (contentType === "yaml") {
    return (
      <div className="w-full">
        <SyntaxHighlighter language="yaml" style={vscDarkPlus} className="rounded-md">
          {formattedContent}
        </SyntaxHighlighter>
      </div>
    )
  } else {
    return (
      <div className="w-full">
        <div className="prose prose-slate dark:prose-invert max-w-none prose-table:w-full prose-table:table-fixed">
          <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
            {contentString}
          </ReactMarkdown>
        </div>
      </div>
    )
  }
}
