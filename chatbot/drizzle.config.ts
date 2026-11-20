import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  dialect: 'sqlite',
  schema: './server/db/schema.ts',
  out: './server/db/migrations/sqlite',
  dbCredentials: {
    url: process.env.TURSO_DATABASE_URL || '.data/db/sqlite.db',
    token: process.env.TURSO_AUTH_TOKEN
  }
})
