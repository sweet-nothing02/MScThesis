import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { createParticipantId, encryptNeptunCode } from '../../utils/pseudonym'

const neptunSchema = z.object({
  neptunCode: z.string().trim().length(6, 'Neptun code must be exactly 6 characters').regex(/^[A-Za-z0-9]{6}$/, 'Neptun code must contain only letters and numbers')
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  const body = await readValidatedBody(event, neptunSchema.parse)
  const code = body.neptunCode.toUpperCase()
  const participantId = createParticipantId(code)

  let user = await db.query.users.findFirst({
    where: () => and(
      eq(schema.users.provider, 'neptun'),
      eq(schema.users.providerId, participantId)
    )
  })

  if (!user) {
    const [newUser] = await db.insert(schema.users).values({
      id: crypto.randomUUID(),
      name: participantId,
      username: participantId,
      email: '',
      avatar: '',
      provider: 'neptun',
      providerId: participantId,
      role: 'student',
      participantId,
      encryptedNeptun: encryptNeptunCode(code),
      assessmentTaskId: 'dynamic_array',
      consentGiven: false
    }).returning()
    user = newUser
  } else if (!user.encryptedNeptun) {
    const [updated] = await db.update(schema.users).set({
      encryptedNeptun: encryptNeptunCode(code)
    }).where(eq(schema.users.id, user.id)).returning()
    if (updated) user = updated
  }

  if (!user) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to authenticate user.'
    })
  }

  // If there were anonymous chats associated with current session ID, reassign to this user
  if (session.id) {
    await db.update(schema.chats).set({
      userId: user.id
    }).where(eq(schema.chats.userId, session.id))
  }

  await setUserSession(event, {
    user: {
      id: user.id,
      name: participantId,
      username: participantId,
      email: '',
      avatar: user.avatar,
      provider: 'neptun',
      providerId: participantId,
      role: 'student',
      participantId,
      consentGiven: Boolean(user.consentGiven),
      consentGivenAt: user.consentGivenAt ? new Date(user.consentGivenAt).toISOString() : null,
      examGradeConsent: Boolean(user.examGradeConsent),
      examGradeConsentAt: user.examGradeConsentAt ? new Date(user.examGradeConsentAt).toISOString() : null,
      assessmentTaskId: user.assessmentTaskId || 'dynamic_array',
      examStartedAt: user.examStartedAt ? new Date(user.examStartedAt).toISOString() : null,
      examSubmittedAt: user.examSubmittedAt ? new Date(user.examSubmittedAt).toISOString() : null
    }
  })

  return {
    success: true,
    consentGiven: Boolean(user.consentGiven),
    examGradeConsent: Boolean(user.examGradeConsent),
    examStartedAt: user.examStartedAt ? new Date(user.examStartedAt).toISOString() : null,
    examSubmittedAt: user.examSubmittedAt ? new Date(user.examSubmittedAt).toISOString() : null
  }
})
