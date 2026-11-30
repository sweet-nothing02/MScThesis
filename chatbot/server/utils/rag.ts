import { embed } from 'ai'
import { google } from '@ai-sdk/google'
import { sql } from 'drizzle-orm'
import { db } from 'hub:db'

export interface RetrievedChunk {
  sourceFile: string
  sourceType: 'pdf' | 'c_code'
  pageRange: string | null
  topic: string | null
  content: string
  distance: number
}

/**
 * Retrieves the top-K most relevant course chunks from Turso/libSQL
 * using DiskANN vector_top_k + cosine distance.
 */
export async function retrieveRelevantChunks(
  query: string,
  options: { topK?: number; maxDistance?: number } = {}
): Promise<string> {
  const trimmed = query.trim()
  if (!trimmed) return ''

  const topK = options.topK ?? 4
  const maxDistance = options.maxDistance ?? 0.45

  try {
    const { embedding } = await embed({
      model: google.textEmbeddingModel('gemini-embedding-001'),
      value: trimmed,
      providerOptions: {
        google: { outputDimensionality: 768 }
      }
    })

    const vecJson = JSON.stringify(embedding)

    const result = await db.all<{
      source_file: string
      source_type: 'pdf' | 'c_code'
      page_range: string | null
      topic: string | null
      content: string
      distance: number
    }>(sql`
      SELECT
        r.source_file,
        r.source_type,
        r.page_range,
        r.topic,
        r.content,
        vector_distance_cos(r.embedding, vector32(${vecJson})) AS distance
      FROM vector_top_k('rag_chunks_vec_idx', vector32(${vecJson}), ${topK}) AS idx
      JOIN rag_chunks AS r ON r.rowid = idx.id
      ORDER BY distance ASC
    `)

    const relevant = result.filter(row => Number(row.distance) <= maxDistance)
    if (relevant.length === 0) {
      return ''
    }

    return relevant
      .map((row) => {
        const location = row.page_range ? `Slides ${row.page_range}` : 'Practice Code'
        const similarity = (1 - Number(row.distance)).toFixed(2)
        return `[Source: ${row.source_file} | ${location} | Similarity: ${similarity}]\n${row.content}`
      })
      .join('\n\n---\n\n')
  } catch (err) {
    // Fail gracefully if rag_chunks is empty/unindexed or embedding API is unavailable
    console.warn('[RAG] Retrieval skipped:', err instanceof Error ? err.message : err)
    return ''
  }
}
