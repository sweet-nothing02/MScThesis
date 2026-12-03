import { sqliteTable, text, integer, index, uniqueIndex, primaryKey, customType } from 'drizzle-orm/sqlite-core'
import { relations } from 'drizzle-orm'

const float32Vector = customType<{ data: number[]; driverData: Buffer }>({
  dataType() {
    return 'F32_BLOB(768)'
  },
  toDriver(value: number[]): Buffer {
    return Buffer.from(new Float32Array(value).buffer)
  },
  fromDriver(value: Buffer): number[] {
    const view = new Float32Array(value.buffer, value.byteOffset, value.byteLength / 4)
    return Array.from(view)
  }
})

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date())
}

export const users = sqliteTable('users', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  email: text('email').notNull().default(''),
  name: text('name').notNull(),
  avatar: text('avatar').notNull().default(''),
  username: text('username').notNull(),
  provider: text('provider', { enum: ['github', 'neptun', 'instructor'] }).notNull(),
  providerId: text('provider_id').notNull(),
  role: text('role', { enum: ['student', 'instructor'] }).notNull().default('student'),
  participantId: text('participant_id'),
  encryptedNeptun: text('encrypted_neptun'),
  consentGiven: integer('consent_given', { mode: 'boolean' }).notNull().default(false),
  consentGivenAt: integer('consent_given_at', { mode: 'timestamp' }),
  examGradeConsent: integer('exam_grade_consent', { mode: 'boolean' }).notNull().default(false),
  examGradeConsentAt: integer('exam_grade_consent_at', { mode: 'timestamp' }),
  assessmentTaskId: text('assessment_task_id').notNull().default('phonebook'),
  examStartedAt: integer('exam_started_at', { mode: 'timestamp' }),
  examSubmittedAt: integer('exam_submitted_at', { mode: 'timestamp' }),
  ...timestamps
}, table => [
  uniqueIndex('users_provider_id_idx').on(table.provider, table.providerId)
])

export const usersRelations = relations(users, ({ many }) => ({
  chats: many(chats),
  codeSnapshots: many(codeSnapshots)
}))

export const chats = sqliteTable('chats', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  title: text('title'),
  userId: text('user_id').notNull(),
  visibility: text('visibility', { enum: ['public', 'private'] }).notNull().default('private'),
  ...timestamps
}, table => [
  index('chats_user_id_idx').on(table.userId)
])

export const chatsRelations = relations(chats, ({ one, many }) => ({
  user: one(users, {
    fields: [chats.userId],
    references: [users.id]
  }),
  messages: many(messages)
}))

export const messages = sqliteTable('messages', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  chatId: text('chat_id').notNull().references(() => chats.id, { onDelete: 'cascade' }),
  role: text('role', { enum: ['user', 'assistant', 'system'] }).notNull(),
  parts: text('parts', { mode: 'json' }),
  ...timestamps
}, table => [
  index('messages_chat_id_idx').on(table.chatId)
])

export const messagesRelations = relations(messages, ({ one }) => ({
  chat: one(chats, {
    fields: [messages.chatId],
    references: [chats.id]
  })
}))

export const votes = sqliteTable('votes', {
  chatId: text('chat_id').notNull().references(() => chats.id, { onDelete: 'cascade' }),
  messageId: text('message_id').notNull().references(() => messages.id, { onDelete: 'cascade' }),
  isUpvoted: integer('is_upvoted', { mode: 'boolean' }).notNull()
}, table => [
  primaryKey({ columns: [table.chatId, table.messageId] })
])

export const votesRelations = relations(votes, ({ one }) => ({
  chat: one(chats, {
    fields: [votes.chatId],
    references: [chats.id]
  }),
  message: one(messages, {
    fields: [votes.messageId],
    references: [messages.id]
  })
}))

export const testRuns = sqliteTable('test_runs', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull().references(() => users.id),
  chatId: text('chat_id'),
  timestamp: integer('timestamp', { mode: 'timestamp' }).notNull().$defaultFn(() => new Date()),
  code: text('code').notNull(),
  compileSuccess: integer('compile_success', { mode: 'boolean' }).notNull(),
  compilerOutput: text('compiler_output'),
  testsPassed: integer('tests_passed').notNull(),
  testsTotal: integer('tests_total').notNull(),
  testDetails: text('test_details', { mode: 'json' })
})

export const ragChunks = sqliteTable('rag_chunks', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  sourceFile: text('source_file').notNull(),
  sourceType: text('source_type', { enum: ['pdf', 'c_code'] }).notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  pageRange: text('page_range'),
  topic: text('topic'),
  content: text('content').notNull(),
  embedding: float32Vector('embedding').notNull(),
  ...timestamps
}, table => [
  index('rag_chunks_source_idx').on(table.sourceFile)
])

export const codeSnapshots = sqliteTable('code_snapshots', {
  id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
  userId: text('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  chatId: text('chat_id'),
  taskId: text('task_id').notNull().default('phonebook'),
  trigger: text('trigger', { enum: ['compile', 'chat_message', 'idle_10m', 'tab_close', 'submit'] }).notNull(),
  code: text('code').notNull(),
  codeLength: integer('code_length').notNull(),
  ...timestamps
}, table => [
  index('code_snapshots_user_id_idx').on(table.userId),
  index('code_snapshots_created_at_idx').on(table.createdAt)
])

export const codeSnapshotsRelations = relations(codeSnapshots, ({ one }) => ({
  user: one(users, {
    fields: [codeSnapshots.userId],
    references: [users.id]
  })
}))
