import type { H3Event } from 'h3'
import type { User } from '#auth-utils'
import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'

export const EXAM_DURATION_MS = 60 * 60 * 1000

/**
 * Ensures a student has an active, non-expired exam session.
 * If the 60-minute window has elapsed, marks examSubmittedAt in DB & session and throws 403.
 */
export async function assertActiveStudentExam(event: H3Event, user: User): Promise<void> {
  if (user.role !== 'student') return

  if (user.examSubmittedAt) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Assessment already submitted. Only one attempt is permitted.'
    })
  }

  if (!user.examStartedAt) {
    throw createError({
      statusCode: 403,
      statusMessage: 'Please start the assessment from the instructions page first.'
    })
  }

  const startedMs = new Date(user.examStartedAt).getTime()
  if (Date.now() - startedMs >= EXAM_DURATION_MS) {
    const now = new Date()
    await db.update(schema.users).set({
      examSubmittedAt: now
    }).where(eq(schema.users.id, user.id))

    await setUserSession(event, {
      user: {
        ...user,
        examSubmittedAt: now.toISOString()
      }
    })

    throw createError({
      statusCode: 403,
      statusMessage: 'Your 60-minute assessment window has expired.'
    })
  }
}
