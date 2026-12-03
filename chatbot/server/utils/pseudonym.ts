import crypto from 'node:crypto'

function getPseudonymSecret(): string {
  return process.env.PSEUDONYM_SECRET || process.env.NUXT_SESSION_PASSWORD || 'dev-pseudonym-secret'
}

function getAesKey(): Buffer {
  return crypto.createHash('sha256').update(getPseudonymSecret()).digest()
}

/**
 * Generates a deterministic, keyed pseudonym ID (e.g. "P-9A4F12C8B301")
 * from a student's Neptun code using HMAC-SHA256.
 */
export function createParticipantId(neptunCode: string): string {
  const normalized = neptunCode.trim().toUpperCase()
  const digest = crypto
    .createHmac('sha256', getPseudonymSecret())
    .update(normalized)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase()

  return `P-${digest}`
}

/**
 * Encrypts a Neptun code using AES-256-GCM so zero plaintext Neptun codes
 * are stored in the database, while allowing authorized re-identification later.
 */
export function encryptNeptunCode(neptunCode: string): string {
  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv)
  const normalized = neptunCode.trim().toUpperCase()
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`
}

/**
 * Decrypts an AES-256-GCM encrypted Neptun code back to the original 6-char code.
 */
export function decryptNeptunCode(payload: string): string {
  const parts = payload.split('.')
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted Neptun payload format')
  }
  const [ivB64, tagB64, dataB64] = parts as [string, string, string]
  const iv = Buffer.from(ivB64, 'base64url')
  const tag = Buffer.from(tagB64, 'base64url')
  const data = Buffer.from(dataB64, 'base64url')

  const decipher = crypto.createDecipheriv('aes-256-gcm', getAesKey(), iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([decipher.update(data), decipher.final()])
  return decrypted.toString('utf8')
}
