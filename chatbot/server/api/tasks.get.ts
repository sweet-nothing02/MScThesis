export default defineEventHandler(async (event) => {
  const query = getQuery(event)
  const taskId = (query.id as string) || 'phonebook'

  const task = getTask(taskId)
  if (!task) {
    throw createError({ statusCode: 404, statusMessage: `Task '${taskId}' not found` })
  }

  return task
})
