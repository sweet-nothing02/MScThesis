export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn, user } = useUserSession()

  // 1. Unauthenticated users must go to /login
  if (!loggedIn.value || !user.value) {
    if (to.path !== '/login') {
      return navigateTo('/login')
    }
    return
  }

  const role = user.value.role || 'student'

  // 2. Instructor flow (can preview /instructions, /exam, /completed, /instructor)
  if (role === 'instructor') {
    if (to.path === '/login' || to.path === '/') {
      return navigateTo('/instructor')
    }
    return
  }

  // 3. Student flow
  if (to.path === '/instructor') {
    return navigateTo('/')
  }

  const consentGiven = Boolean(user.value.consentGiven)
  if (!consentGiven) {
    if (to.path !== '/consent') {
      return navigateTo('/consent')
    }
    return
  }

  // Already submitted: lock into /completed (one attempt per Neptun)
  if (user.value.examSubmittedAt) {
    if (to.path !== '/completed') {
      return navigateTo('/completed')
    }
    return
  }

  // Exam started and still active: direct to /exam (allow viewing /instructions too)
  if (user.value.examStartedAt) {
    if (to.path === '/login' || to.path === '/consent' || to.path === '/' || to.path === '/completed') {
      return navigateTo('/exam')
    }
    return
  }

  // Consent given, exam not started yet: direct to /instructions, block /exam and /completed
  if (to.path === '/login' || to.path === '/consent' || to.path === '/' || to.path === '/exam' || to.path === '/completed') {
    return navigateTo('/instructions')
  }
})
