import { createStore, type HybridQueryResult, type SearchResult } from "@miadisabelle/qmd"
import type { PdeQmdDocument } from "@/lib/pde-types"

export interface PdeQmdRetrievalConfig {
  dbPath: string
  configPath?: string
  collection?: string
  collections?: string[]
  limit?: number
  mode?: "hybrid" | "lex" | "vector"
  rerank?: boolean
}

function hybridToDocument(result: HybridQueryResult): PdeQmdDocument {
  return {
    id: result.docid,
    title: result.title,
    path: result.displayPath || result.file,
    citation: result.displayPath || result.file,
    excerpt: result.bestChunk || result.body,
    score: result.score,
  }
}

function searchToDocument(result: SearchResult): PdeQmdDocument {
  return {
    id: result.docid,
    title: result.title,
    path: result.displayPath || result.filepath,
    citation: result.displayPath || result.filepath,
    excerpt: result.body ?? result.title,
    score: result.score,
  }
}

export async function retrievePdeQmdDocuments(
  queries: string[],
  config: PdeQmdRetrievalConfig,
): Promise<PdeQmdDocument[]> {
  const uniqueQueries = Array.from(new Set(queries.map((query) => query.trim()).filter(Boolean)))
  if (uniqueQueries.length === 0) return []

  const store = await createStore({
    dbPath: config.dbPath,
    configPath: config.configPath,
  })

  try {
    const documents: PdeQmdDocument[] = []
    const seen = new Set<string>()
    const limit = config.limit ?? 5

    for (const query of uniqueQueries) {
      const results =
        config.mode === "lex"
          ? (await store.searchLex(query, { limit, collection: config.collection })).map(searchToDocument)
          : config.mode === "vector"
            ? (await store.searchVector(query, { limit, collection: config.collection })).map(searchToDocument)
            : (await store.search({
                query,
                limit,
                collection: config.collection,
                collections: config.collections,
                rerank: config.rerank ?? true,
              })).map(hybridToDocument)

      for (const document of results) {
        const key = document.citation || document.path || document.id || document.excerpt
        if (seen.has(key)) continue
        seen.add(key)
        documents.push(document)
      }
    }

    return documents
  } finally {
    await store.close()
  }
}
