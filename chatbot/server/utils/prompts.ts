import fs from 'node:fs'
import path from 'node:path'

// Cache prompts in memory across requests
const promptCache = new Map<string, string>()

/**
 * Loads a markdown prompt template from server/prompts/
 */
export function getPrompt(name: string): string {
  if (promptCache.has(name)) {
    return promptCache.get(name)!
  }

  const promptPath = path.resolve(process.cwd(), 'server', 'prompts', `${name}.md`)
  if (!fs.existsSync(promptPath)) {
    console.warn(`Prompt file not found: ${promptPath}`)
    return ''
  }

  const content = fs.readFileSync(promptPath, 'utf-8')
  promptCache.set(name, content)
  return content
}

/**
 * Builds the complete system prompt for the active Socratic chat session
 */
export function buildSocraticSystemPrompt(params: {
  studentName?: string
  neptunCode?: string
  taskTitle?: string
  currentCode?: string
  ragPassages?: string
}): string {
  const baseTutor = getPrompt('tutor-persona')
  const inspection = getPrompt('inspection-rules')
  const ragGrounding = getPrompt('rag-grounding')

  const codeContext = params.currentCode
    ? `\n### STUDENT'S CURRENT EDITOR CODE:\n\`\`\`c\n${params.currentCode}\n\`\`\`\n`
    : '\n(No code currently in editor)\n'

  const filledTutor = baseTutor
    .replace('{{studentName}}', params.studentName || 'Student')
    .replace('{{neptunCode}}', params.neptunCode || 'N/A')
    .replace('{{taskTitle}}', params.taskTitle || 'C Programming Assessment Task')
    .replace('{{codeContext}}', codeContext)

  const filledRag = params.ragPassages
    ? ragGrounding.replace('{{ragPassages}}', params.ragPassages)
    : ''

  return [
    filledTutor,
    inspection,
    filledRag
  ].filter(Boolean).join('\n\n---\n\n')
}
