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

  await assertActiveStudentExam(event, session.user)

  const { id } = await getValidatedRouterParams(event, z.object({
    id: z.string()
  }).parse)

  const { messages, currentCode, taskTitle, taskId } = await readValidatedBody(event, z.object({
    messages: z.array(z.custom<UIMessage>()),
    currentCode: z.string().optional(),
    taskTitle: z.string().optional(),
    taskId: z.string().optional()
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

  // 2. Persist student's last message to database + log interleaved code snapshot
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

    if (typeof currentCode === 'string') {
      await logCodeSnapshot({
        userId: session.user.id,
        chatId: id,
        taskId: taskId || 'phonebook',
        trigger: 'chat_message',
        code: currentCode
      })
    }
  }

  // 3. Retrieve relevant course lecture excerpts for RAG grounding
  // Include up to the last 3 user messages so follow-up questions ("was it in the lectures?")
  // retain the active technical topic (e.g., "realloc").
  const recentUserTexts = messages
    .filter(m => m.role === 'user')
    .slice(-3)
    .map(m =>
      m.parts
        ?.filter((p): p is { type: 'text'; text: string } => p.type === 'text' && typeof p.text === 'string')
        .map(p => p.text)
        .join(' ')
        .trim()
    )
    .filter(Boolean)

  const ragQueryText = recentUserTexts.reverse().join('\n')

  const ragPassages = ragQueryText
    ? await retrieveRelevantChunks(ragQueryText, { topK: 4, maxDistance: 0.45 })
    : ''

  // 4. Build Code-Aware Socratic System Instructions from external prompts + RAG
  // Never pass raw Neptun code to the AI provider (use pseudonymized participantId)
  const socraticInstructions = buildSocraticSystemPrompt({
    studentName: session.user.participantId || session.user.username || 'Participant',
    taskTitle,
    currentCode,
    ragPassages
  })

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
