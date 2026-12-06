export function feedExcerpt(markdown: string) {
  const prose = markdown.replace(/\r\n?/g, "\n")
    .replace(/<!--[\s\S]*?(?:-->|$)/g, "")
    .replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?(?:^ {0,3}\1\s*$|(?![\s\S]))/gm, "")
    .replace(/^(?:\s*#{1,6}\s.*|\s*>.*|\s*[-*_]{3,}\s*|\s*https?:\/\/\S+\s*)$/gm, "\n")
  const paragraphs = prose.split(/\n\s*\n/).map(text => text
    .replace(/!?\[([^\]]*)\]\([^)]+\)/g, "$1").replace(/[*_`]/g, "")
    .replace(/\s+/g, " ").trim()).filter(text => text.length >= 20)
  const excerpt = paragraphs.slice(0, 2).join("\n\n")
  return excerpt.length > 600 ? excerpt.slice(0, 599).replace(/\s+\S*$/, "") + "…" : excerpt
}
