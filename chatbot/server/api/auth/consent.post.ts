import { db, schema } from 'hub:db'
import { eq } from 'drizzle-orm'
import { z } from 'zod'

const consentSchema = z.object({
  examGradeConsent: z.boolean().default(false)
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)

  if (!session.user || !session.user.id) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Unauthorized. Please log in first.'
    })
  }

  const body = await readValidatedBody(event, consentSchema.parse)
  const now = new Date()

  await db.update(schema.users).set({
    consentGiven: true,
    consentGivenAt: now,
    examGradeConsent: body.examGradeConsent,
    examGradeConsentAt: body.examGradeConsent ? now : null
  }).where(eq(schema.users.id, session.user.id))

  await setUserSession(event, {
    user: {
      ...session.user,
      consentGiven: true,
      consentGivenAt: now.toISOString(),
      examGradeConsent: body.examGradeConsent,
      examGradeConsentAt: body.examGradeConsent ? now.toISOString() : null
    }
  })

  return {
    success: true,
    consentGiven: true,
    consentGivenAt: now.toISOString(),
    examGradeConsent: body.examGradeConsent,
    examGradeConsentAt: body.examGradeConsent ? now.toISOString() : null
  }
})
