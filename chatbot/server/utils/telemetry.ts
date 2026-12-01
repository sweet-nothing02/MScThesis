import { db, schema } from 'hub:db'

export type CodeSnapshotTrigger = 'compile' | 'chat_message' | 'idle_10m' | 'tab_close' | 'submit'

/**
 * Persists a timestamped code snapshot for interleaved telemetry analysis.
 * Failures are logged without interrupting the student's compile/chat flow.
 */
export async function logCodeSnapshot(params: {
  userId: string
  chatId?: string | null
  taskId?: string
  trigger: CodeSnapshotTrigger
  code: string
}): Promise<void> {
  try {
    await db.insert(schema.codeSnapshots).values({
      userId: params.userId,
      chatId: params.chatId || null,
      taskId: params.taskId || 'phonebook',
      trigger: params.trigger,
      code: params.code,
      codeLength: params.code.length
    })
  } catch (err) {
    console.error(`[Telemetry] Failed to log code snapshot (${params.trigger}):`, err)
  }
}
