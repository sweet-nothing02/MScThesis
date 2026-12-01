import crypto from 'node:crypto'
import { db, schema } from 'hub:db'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'

const instructorSchema = z.object({
  name: z.string().trim().optional(),
  password: z.string().min(1, 'Password is required.')
})

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8')
  const bufB = Buffer.from(b, 'utf-8')
  if (bufA.length !== bufB.length) {
    return false
  }
  return crypto.timingSafeEqual(bufA, bufB)
}

export default defineEventHandler(async (event) => {
  const expectedPassword = process.env.INSTRUCTOR_PASSWORD
  if (!expectedPassword) {
    throw createError({
      statusCode: 503,
      statusMessage: 'Instructor authentication is not configured (INSTRUCTOR_PASSWORD missing).'
    })
  }

  const body = await readValidatedBody(event, instructorSchema.parse)
  if (!safeCompare(body.password, expectedPassword)) {
    throw createError({
      statusCode: 401,
      statusMessage: 'Invalid instructor password.'
    })
  }

  const instructorName = body.name || 'Course Instructor'

  let user = await db.query.users.findFirst({
    where: () => and(
      eq(schema.users.provider, 'instructor'),
      eq(schema.users.providerId, 'instructor')
    )
  })

  if (!user) {
    const [newUser] = await db.insert(schema.users).values({
      id: crypto.randomUUID(),
      name: instructorName,
      username: 'instructor',
      email: 'instructor@uni.hu',
      avatar: '',
      provider: 'instructor',
      providerId: 'instructor',
      role: 'instructor',
      consentGiven: true
    }).returning()
    user = newUser
  }

  if (!user) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Failed to authenticate instructor.'
    })
  }

  await setUserSession(event, {
    user: {
      id: user.id,
      name: instructorName,
      username: user.username,
      email: user.email,
      avatar: user.avatar,
      provider: 'instructor',
      providerId: 'instructor',
      role: 'instructor',
      consentGiven: true
    }
  })

  return {
    success: true
  }
})
