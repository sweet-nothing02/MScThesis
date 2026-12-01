import { z } from 'zod'
import { logCodeSnapshot } from '../../utils/telemetry'

const snapshotSchema = z.object({
  code: z.string(),
  chatId: z.string().optional(),
  taskId: z.string().default('phonebook'),
  trigger: z.enum(['idle_10m', 'tab_close']).default('idle_10m')
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user || !session.user.id) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized. Please log in first.' })
  }

  const body = await readValidatedBody(event, snapshotSchema.parse)

  await logCodeSnapshot({
    userId: session.user.id,
    chatId: body.chatId,
    taskId: body.taskId,
    trigger: body.trigger,
    code: body.code
  })

  return { success: true }
})
