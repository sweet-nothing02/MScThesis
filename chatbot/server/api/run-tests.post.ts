import { z } from 'zod'
import { db, schema } from 'hub:db'
import { getTaskTestHarness } from '../utils/tasks'
import { logCodeSnapshot } from '../utils/telemetry'
import { assertActiveStudentExam } from '../utils/exam'

const runSchema = z.object({
  code: z.string(),
  chatId: z.string().optional(),
  taskId: z.string().default('phonebook')
})

export default defineEventHandler(async (event) => {
  const session = await getUserSession(event)
  if (!session.user || !session.user.id) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized. Please log in first.' })
  }

  await assertActiveStudentExam(event, session.user)

  const { code, chatId, taskId } = await readValidatedBody(event, runSchema.parse)

  // 1. Hidden Test Suite Harness (loaded from server/tasks/[taskId]/test_harness.c)
  let harnessTemplate: string
  try {
    harnessTemplate = getTaskTestHarness(taskId)
  } catch {
    throw createError({ statusCode: 404, statusMessage: `Test harness for task '${taskId}' not found` })
  }

  const fullCode = harnessTemplate.replace('{{STUDENT_CODE}}', code)

  // 2. Call Judge0 CE API with base64 encoding (prevents UTF-8 400 errors from GCC compiler characters)
  try {
    const encodedSource = Buffer.from(fullCode, 'utf-8').toString('base64')

    const response: any = await $fetch('https://ce.judge0.com/submissions?base64_encoded=true&wait=true', {
      method: 'POST',
      body: {
        source_code: encodedSource,
        language_id: 50
      }
    })

    const decodeB64 = (val?: string | null) => {
      if (!val) return ''
      try {
        return Buffer.from(val, 'base64').toString('utf-8')
      } catch {
        return val
      }
    }

    const stdout = decodeB64(response.stdout)
    const stderr = decodeB64(response.stderr)
    const compileOutput = decodeB64(response.compile_output)
    const fullCompilerOutput = compileOutput || stderr || (response.status?.description ? `Status: ${response.status.description}` : '')

    // Judge0 Status ID 3 = Accepted, ID 6 = Compilation Error
    const isCompiled = response.status?.id === 3
    const compileSuccess = isCompiled && !compileOutput

    // 3. Parse Test Assertions dynamically
    const tests = [
      {
        id: 1,
        name: 'Add within initial capacity',
        passed: stdout.includes('TEST_1:PASS'),
        detail: stdout.includes('TEST_1:PASS') ? 'Passed' : stdout.split('\n').find(l => l.startsWith('TEST_1:FAIL')) || 'Failed'
      },
      {
        id: 2,
        name: 'Fill to initial capacity',
        passed: stdout.includes('TEST_2:PASS'),
        detail: stdout.includes('TEST_2:PASS') ? 'Passed' : stdout.split('\n').find(l => l.startsWith('TEST_2:FAIL')) || 'Failed'
      },
      {
        id: 3,
        name: 'Dynamic reallocation & doubling',
        passed: stdout.includes('TEST_3:PASS'),
        detail: stdout.includes('TEST_3:PASS') ? 'Passed' : stdout.split('\n').find(l => l.startsWith('TEST_3:FAIL')) || 'Failed'
      }
    ]

    const testsPassed = tests.filter(t => t.passed).length

    // 4. Log to Telemetry DB (test_runs + code_snapshots)
    try {
      await db.insert(schema.testRuns).values({
        userId: session.user.id,
        chatId: chatId || null,
        code,
        compileSuccess,
        compilerOutput: fullCompilerOutput || 'Compilation successful.',
        testsPassed,
        testsTotal: tests.length,
        testDetails: JSON.stringify(tests)
      })
    } catch (dbErr) {
      console.error('Failed to log test run telemetry:', dbErr)
    }

    await logCodeSnapshot({
      userId: session.user.id,
      chatId,
      taskId,
      trigger: 'compile',
      code
    })

    return {
      compileSuccess,
      compilerOutput: fullCompilerOutput || 'Compilation successful (exit code 0).',
      testsPassed,
      testsTotal: tests.length,
      tests,
      status: response.status?.description || 'Executed'
    }
  } catch (err: any) {
    console.error('Judge0 API execution error:', err?.data || err?.message || err)
    throw createError({
      statusCode: 502,
      statusMessage: err?.data?.error || err?.message || 'Code execution service unreachable'
    })
  }
})
