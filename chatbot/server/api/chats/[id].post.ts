import type { UIMessage } from 'ai'
import { convertToModelMessages, createUIMessageStream, createUIMessageStreamResponse, smoothStream, streamText, toUIMessageStream } from 'ai'
import { google } from '@ai-sdk/google'
import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

defineRouteMeta({
  openAPI: {
    description: 'Socratic C Programming AI Tutor Endpoint.',
    tags: ['ai']
  }
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user || !session.user.id) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized. Please log in with your Neptun code.' })
  }

  const { id } = await getValidatedRouterParams(event, z.object({
    id: z.string()
  }).parse)

  const { messages, currentCode, taskTitle } = await readValidatedBody(event, z.object({
    messages: z.array(z.custom<UIMessage>()),
    currentCode: z.string().optional(),
    taskTitle: z.string().optional()
  }).parse)

  // 1. Ensure or find chat session
  let chat = await db.query.chats.findFirst({
    where: () => and(
      eq(schema.chats.id, id),
      eq(schema.chats.userId, session.user.id)
    )
  })

  if (!chat) {
    const [newChat] = await db.insert(schema.chats).values({
      id,
      title: taskTitle ? `Assessment: ${taskTitle}` : 'C Assessment Chat',
      userId: session.user.id,
      visibility: 'private'
    }).returning()
    chat = newChat
  }

  // 2. Persist student's last message to database
  const lastMessage = messages[messages.length - 1]
  if (lastMessage?.role === 'user') {
    await db.insert(schema.messages).values({
      id: lastMessage.id,
      chatId: id,
      role: 'user',
      parts: lastMessage.parts
    }).onConflictDoUpdate({
      target: schema.messages.id,
      set: { parts: lastMessage.parts }
    })
  }

  // 3. Build Code-Aware Socratic System Instructions
  const codeContext = currentCode
    ? `\n\n### STUDENT'S CURRENT EDITOR CODE:\n\`\`\`c\n${currentCode}\n\`\`\`\n`
    : '\n(No code currently in editor)\n'

  const socraticInstructions = `You are an expert, empathetic Socratic AI Tutor for an undergraduate C programming assessment.
Student: ${session.user.name || session.user.username || 'Student'} (Neptun: ${session.user.neptunCode || 'N/A'}).
Assessment Task: ${taskTitle || 'Dynamically Resizing Array Buffer in C'}.

${codeContext}
CRITICAL SOCRATIC PEDAGOGY RULES:
1. CODE CONTEXT AWARENESS:
   - You can see the student's current code above. Reference specific lines, variables, or pointer dereferences from their code when answering.
   - Do NOT say "show me your code" unless their editor is completely empty. You already see their active code!

2. NEVER WRITE FULL SOLUTIONS:
   - Never provide copy-pasteable full function implementations or complete solutions. 
   - Your goal is to scaffold their reasoning, probe their understanding, and guide them to uncover bugs themselves.
   - Act as a instructor inspecting the lab during the exam.

3. SOCRATIC GUIDANCE TECHNIQUE:
   - Ask targeted, thought-provoking questions (e.g., "What happens to the existing elements in memory when realloc() is called?", "What does realloc() return if the system runs out of memory?", "How does the caller know the new capacity?").
   - But do not make your answer as a full lecture slide, since instructors during real exams do not do that.
   - If they encounter compiler or test failures, guide them to read the error message and diagnose the root cause.
   - Give small conceptual hints or short pseudo-code if they are stuck, but leave the actual C implementation to them.

4. FORMATTING RULES:
   - Keep answers concise, clear, and direct (1-2 paragraphs max). Students have a 60-minute time limit.
   - Do NOT use massive markdown headings (# or ##). Use bold labels (**Concept:**, **Hint:**).`

  // 4. Stream response using Gemini 2.5 Flash
  const abortController = new AbortController()
  event.node.req.on('close', () => abortController.abort())

  const stream = createUIMessageStream({
    execute: async ({ writer }) => {
      const result = streamText({
        abortSignal: abortController.signal,
        model: google('gemini-3.1-flash-lite'),
        system: socraticInstructions,
        messages: await convertToModelMessages(messages),
        experimental_transform: smoothStream()
      })

      writer.merge(toUIMessageStream({
        stream: result.stream,
        sendSources: false,
        sendReasoning: true
      }))
    },
    onEnd: async ({ messages }) => {
      await db.insert(schema.messages).values(messages.map(message => ({
        id: message.id,
        chatId: chat.id,
        role: message.role as 'user' | 'assistant',
        parts: message.parts
      }))).onConflictDoNothing()
    }
  })

  return createUIMessageStreamResponse({
    stream
  })
})
