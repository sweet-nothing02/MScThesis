import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'

const EXAM_DURATION_MS = 60 * 60 * 1000

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user || !session.user.id) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized. Please log in first.' })
  }

  if (session.user.role === 'student' && !session.user.consentGiven) {
    throw createError({ statusCode: 403, statusMessage: 'Data collection consent is required before starting.' })
  }

  const dbUser = await db.query.users.findFirst({
    where: () => eq(schema.users.id, session.user!.id)
  })

  if (!dbUser) {
    throw createError({ statusCode: 404, statusMessage: 'User record not found.' })
  }

  // Enforce single attempt per Neptun code
  if (dbUser.examSubmittedAt) {
    await setUserSession(event, {
      user: {
        ...session.user,
        examSubmittedAt: new Date(dbUser.examSubmittedAt).toISOString()
      }
    })
    throw createError({
      statusCode: 403,
      statusMessage: 'Assessment already completed. Only one attempt per Neptun code is permitted.'
    })
  }

  const now = new Date()
  let startedAt = dbUser.examStartedAt ? new Date(dbUser.examStartedAt) : null

  if (startedAt && (now.getTime() - startedAt.getTime() >= EXAM_DURATION_MS)) {
    // Window already expired — mark as submitted and block re-entry
    await db.update(schema.users).set({
      examSubmittedAt: now
    }).where(eq(schema.users.id, dbUser.id))

    await setUserSession(event, {
      user: {
        ...session.user,
        examStartedAt: startedAt.toISOString(),
        examSubmittedAt: now.toISOString()
      }
    })

    throw createError({
      statusCode: 403,
      statusMessage: 'Your 60-minute assessment window has expired.'
    })
  }

  if (!startedAt) {
    startedAt = now
    await db.update(schema.users).set({
      examStartedAt: startedAt
    }).where(eq(schema.users.id, dbUser.id))
  }

  await setUserSession(event, {
    user: {
      ...session.user,
      assessmentTaskId: dbUser.assessmentTaskId,
      examStartedAt: startedAt.toISOString(),
      examSubmittedAt: null
    }
  })

  return {
    success: true,
    assessmentTaskId: dbUser.assessmentTaskId,
    examStartedAt: startedAt.toISOString()
  }
})
