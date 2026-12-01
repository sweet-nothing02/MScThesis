<script setup lang="ts">
definePageMeta({
  layout: 'plain'
})

const { loggedIn, user } = useUserSession()

onMounted(() => {
  if (!loggedIn.value || !user.value) {
    navigateTo('/login')
    return
  }

  if (user.value.role === 'instructor') {
    navigateTo('/instructor')
    return
  }

  if (!user.value.consentGiven) {
    navigateTo('/consent')
  } else if (user.value.examSubmittedAt) {
    navigateTo('/completed')
  } else if (user.value.examStartedAt) {
    navigateTo('/exam')
  } else {
    navigateTo('/instructions')
  }
})
</script>

<template>
  <div class="flex-1 flex items-center justify-center p-6">
    <div class="flex items-center gap-3 text-sm text-muted">
      <UIcon name="i-lucide-loader-circle" class="size-5 animate-spin text-primary" />
      <span>Redirecting...</span>
    </div>
  </div>
</template>
