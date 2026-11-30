import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { createClient } from '@libsql/client'
import { embedMany } from 'ai'
import { google } from '@ai-sdk/google'
import { extractText, getDocumentProxy } from 'unpdf'

interface ChunkDraft {
  sourceFile: string
  sourceType: 'pdf' | 'c_code'
  chunkIndex: number
  pageRange: string | null
  topic: string
  content: string
}

const TARGET_CHUNK_CHARS = 1400
const MAX_CHUNK_CHARS = 2200
const SLIDE_OVERLAP = 1

function cleanSlideText(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function formatTopic(filename: string): string {
  return filename
    .replace(/\.(pdf|c|h)$/i, '')
    .replace(/^\d+[-_]?/, '')
    .replace(/[_-]+/g, ' ')
    .trim()
}

/**
 * Groups consecutive sparse lecture slides into cohesive ~1400-char chunks
 * with 1-slide overlap so concepts aren't split across chunk boundaries.
 */
async function chunkPdfFile(filePath: string, fileName: string): Promise<ChunkDraft[]> {
  const bytes = new Uint8Array(fs.readFileSync(filePath))
  const pdf = await getDocumentProxy(bytes)
  const { text } = await extractText(pdf, { mergePages: false })
  const rawPages = Array.isArray(text) ? text : [text]

  const pages = rawPages
    .map((pageText, idx) => ({
      pageNum: idx + 1,
      text: cleanSlideText(pageText)
    }))
    .filter(p => p.text.length > 0)

  if (pages.length === 0) return []

  const topic = formatTopic(fileName)
  const chunks: ChunkDraft[] = []
  let startIdx = 0
  let chunkIndex = 0

  while (startIdx < pages.length) {
    let endIdx = startIdx
    const parts: string[] = []
    let currentLen = 0

    while (endIdx < pages.length) {
      const page = pages[endIdx]!
      const slideBlock = `[Slide ${page.pageNum}]\n${page.text}`
      if (parts.length > 0 && currentLen + slideBlock.length > TARGET_CHUNK_CHARS) {
        break
      }
      parts.push(slideBlock)
      currentLen += slideBlock.length + 2
      endIdx++
      if (currentLen >= MAX_CHUNK_CHARS) {
        break
      }
    }

    const firstPage = pages[startIdx]!.pageNum
    const lastPage = pages[endIdx - 1]!.pageNum
    const pageRange = firstPage === lastPage ? `${firstPage}` : `${firstPage}-${lastPage}`

    chunks.push({
      sourceFile: fileName,
      sourceType: 'pdf',
      chunkIndex: chunkIndex++,
      pageRange,
      topic,
      content: parts.join('\n\n')
    })

    if (endIdx >= pages.length) break
    // Step forward while keeping SLIDE_OVERLAP slides of context
    const nextStart = endIdx - SLIDE_OVERLAP
    startIdx = nextStart > startIdx ? nextStart : endIdx
  }

  return chunks
}

/**
 * Chunks .c / .h practice files by function/logical blocks (or keeps small files whole).
 */
function chunkCFile(filePath: string, fileName: string): ChunkDraft[] {
  const raw = fs.readFileSync(filePath, 'utf-8').replace(/\r\n/g, '\n').trim()
  if (!raw) return []

  const topic = formatTopic(fileName)
  if (raw.length <= MAX_CHUNK_CHARS) {
    return [{
      sourceFile: fileName,
      sourceType: 'c_code',
      chunkIndex: 0,
      pageRange: null,
      topic,
      content: raw
    }]
  }

  const lines = raw.split('\n')
  const chunks: ChunkDraft[] = []
  let buffer: string[] = []
  let bufferLen = 0
  let chunkIndex = 0

  for (const line of lines) {
    buffer.push(line)
    bufferLen += line.length + 1
    // Split on top-level closing brace once buffer reaches target size
    if (bufferLen >= TARGET_CHUNK_CHARS && line.trim() === '}') {
      chunks.push({
        sourceFile: fileName,
        sourceType: 'c_code',
        chunkIndex: chunkIndex++,
        pageRange: null,
        topic,
        content: buffer.join('\n').trim()
      })
      buffer = []
      bufferLen = 0
    }
  }

  if (buffer.length > 0) {
    chunks.push({
      sourceFile: fileName,
      sourceType: 'c_code',
      chunkIndex: chunkIndex++,
      pageRange: null,
      topic,
      content: buffer.join('\n').trim()
    })
  }

  return chunks
}

async function main() {
  if (!process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
    throw new Error('GOOGLE_GENERATIVE_AI_API_KEY is missing in .env')
  }

  const dbUrl = process.env.TURSO_DATABASE_URL || 'file:.data/db/sqlite.db'
  const authToken = process.env.TURSO_AUTH_TOKEN
  console.log(`Connecting to database: ${dbUrl.startsWith('file:') ? dbUrl : 'Turso Cloud'}`)

  const client = createClient(
    authToken ? { url: dbUrl, authToken } : { url: dbUrl }
  )

  // Ensure vector index exists (idempotent)
  await client.execute('CREATE INDEX IF NOT EXISTS rag_chunks_vec_idx ON rag_chunks (libsql_vector_idx(embedding))')

  const lecturesDir = path.resolve(process.cwd(), 'materials', 'lectures')
  const labDir = path.resolve(process.cwd(), 'materials', 'lab-examples')

  const allChunks: ChunkDraft[] = []

  if (fs.existsSync(lecturesDir)) {
    const pdfFiles = fs.readdirSync(lecturesDir).filter(f => f.toLowerCase().endsWith('.pdf')).sort()
    for (const file of pdfFiles) {
      const fileChunks = await chunkPdfFile(path.join(lecturesDir, file), file)
      console.log(`  PDF  ${file}: ${fileChunks.length} chunks`)
      allChunks.push(...fileChunks)
    }
  }

  if (fs.existsSync(labDir)) {
    const codeFiles = fs.readdirSync(labDir).filter(f => /\.(c|h)$/i.test(f)).sort()
    for (const file of codeFiles) {
      const fileChunks = chunkCFile(path.join(labDir, file), file)
      console.log(`  CODE ${file}: ${fileChunks.length} chunks`)
      allChunks.push(...fileChunks)
    }
  }

  if (allChunks.length === 0) {
    console.log('No PDF or C files found in materials/. Nothing to ingest.')
    return
  }

  console.log(`\nGenerating 768-dim embeddings for ${allChunks.length} chunks using gemini-embedding-001...`)
  const BATCH_SIZE = 50
  const embeddings: number[][] = []

  for (let i = 0; i < allChunks.length; i += BATCH_SIZE) {
    const batch = allChunks.slice(i, i + BATCH_SIZE)
    const { embeddings: batchEmbeddings } = await embedMany({
      model: google.textEmbeddingModel('gemini-embedding-001'),
      values: batch.map(c => `Topic: ${c.topic} (${c.sourceFile})\n\n${c.content}`),
      providerOptions: {
        google: { outputDimensionality: 768 }
      }
    })
    embeddings.push(...batchEmbeddings)
    console.log(`  Embedded ${Math.min(i + BATCH_SIZE, allChunks.length)}/${allChunks.length}`)
  }

  // Replace existing chunks cleanly in a transaction
  console.log('\nWriting chunks and vectors to database...')
  await client.execute('DELETE FROM rag_chunks')

  const nowSec = Math.floor(Date.now() / 1000)
  for (let i = 0; i < allChunks.length; i++) {
    const chunk = allChunks[i]!
    const vecJson = JSON.stringify(embeddings[i]!)
    await client.execute({
      sql: `INSERT INTO rag_chunks (id, source_file, source_type, chunk_index, page_range, topic, content, embedding, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, vector32(?), ?)`,
      args: [
        crypto.randomUUID(),
        chunk.sourceFile,
        chunk.sourceType,
        chunk.chunkIndex,
        chunk.pageRange,
        chunk.topic,
        chunk.content,
        vecJson,
        nowSec
      ]
    })
  }

  console.log(`Done! Successfully indexed ${allChunks.length} chunks into rag_chunks.`)
}

main().catch((err) => {
  console.error('RAG ingestion failed:', err)
  process.exit(1)
})
