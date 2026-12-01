import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { logCodeSnapshot } from '../../utils/telemetry'

const submitSchema = z.object({
  code: z.string().optional(),
  chatId: z.string().optional(),
  taskId: z.string().default('phonebook')
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user || !session.user.id) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized. Please log in first.' })
  }

  const body = await readValidatedBody(event, submitSchema.parse)

  const dbUser = await db.query.users.findFirst({
    where: () => eq(schema.users.id, session.user!.id)
  })

  if (!dbUser) {
    throw createError({ statusCode: 404, statusMessage: 'User record not found.' })
  }

  if (dbUser.examSubmittedAt) {
    return {
      success: true,
      alreadySubmitted: true,
      examSubmittedAt: new Date(dbUser.examSubmittedAt).toISOString()
    }
  }

  const now = new Date()

  if (typeof body.code === 'string') {
    await logCodeSnapshot({
      userId: dbUser.id,
      chatId: body.chatId,
      taskId: body.taskId,
      trigger: 'submit',
      code: body.code
    })
  }

  await db.update(schema.users).set({
    examSubmittedAt: now
  }).where(eq(schema.users.id, dbUser.id))

  await setUserSession(event, {
    user: {
      ...session.user,
      examSubmittedAt: now.toISOString()
    }
  })

  return {
    success: true,
    alreadySubmitted: false,
    examSubmittedAt: now.toISOString()
  }
})
