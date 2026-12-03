import fs from 'node:fs'
import path from 'node:path'

export interface TaskTestCase {
  id: number
  name: string
}

export interface TaskDefinition {
  id: string
  title: string
  difficulty: string
  timeLimit: string
  functionSignature: string
  description: string
  constraints: string[]
  sampleInput: string
  sampleOutput: string
  starterCode: string
  testCases?: TaskTestCase[]
}

const taskCache = new Map<string, TaskDefinition>()

/**
 * Loads a task definition and its starter code from server/tasks/[taskId]
 */
export function getTask(taskId = 'dynamic_array'): TaskDefinition | null {
  if (taskCache.has(taskId)) {
    return taskCache.get(taskId)!
  }

  const taskDir = path.resolve(process.cwd(), 'server', 'tasks', taskId)
  const metaPath = path.join(taskDir, 'task.json')
  const starterPath = path.join(taskDir, 'starter.c')

  if (!fs.existsSync(metaPath) || !fs.existsSync(starterPath)) {
    console.warn(`Task files missing in ${taskDir}`)
    return null
  }

  const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'))
  const starterCode = fs.readFileSync(starterPath, 'utf-8')

  const task: TaskDefinition = {
    ...meta,
    starterCode
  }

  taskCache.set(taskId, task)
  return task
}

/**
 * Loads the test harness C template for a given task
 */
export function getTaskTestHarness(taskId = 'dynamic_array'): string {
  const harnessPath = path.resolve(process.cwd(), 'server', 'tasks', taskId, 'test_harness.c')
  if (!fs.existsSync(harnessPath)) {
    throw new Error(`Test harness not found for task: ${taskId}`)
  }
  return fs.readFileSync(harnessPath, 'utf-8')
}
