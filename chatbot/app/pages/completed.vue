<script setup lang="ts">
definePageMeta({
  layout: 'plain'
})

const { user, clear } = useUserSession()
const { csrf, headerName } = useCsrf()
const loggingOut = ref(false)

const formattedSubmittedAt = computed(() => {
  if (!user.value?.examSubmittedAt) return ''
  return new Date(user.value.examSubmittedAt).toLocaleString()
})

async function logout() {
  loggingOut.value = true
  try {
    await $fetch('/api/auth/logout', {
      method: 'POST',
      headers: { [headerName]: csrf }
    })
    await clear()
    await navigateTo('/login')
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <div class="flex-1 flex items-center justify-center p-4 sm:p-6">
    <UCard class="w-full max-w-lg shadow-xl ring-1 ring-neutral-200 dark:ring-neutral-800 text-center space-y-6">
      <div class="space-y-3">
        <div class="inline-flex p-3.5 rounded-2xl bg-emerald-500/10 text-emerald-500 ring-1 ring-emerald-500/20">
          <UIcon name="i-lucide-check-circle-2" class="size-9" />
        </div>
        <h1 class="text-2xl font-extrabold tracking-tight text-highlighted">
          Assessment Completed
        </h1>
        <p class="text-sm text-muted">
          Thank you for participating in the ELTE C Programming Socratic AI Research Study.
        </p>
      </div>

      <div class="p-4 rounded-xl bg-neutral-100/70 dark:bg-neutral-900/60 border border-neutral-200 dark:border-neutral-800 text-xs space-y-2 text-left">
        <div class="flex items-center justify-between">
          <span class="text-muted">Participant ID</span>
          <span class="font-mono font-bold text-highlighted">{{ user?.participantId || 'N/A' }}</span>
        </div>
        <div v-if="formattedSubmittedAt" class="flex items-center justify-between">
          <span class="text-muted">Submitted At</span>
          <span class="font-mono text-highlighted">{{ formattedSubmittedAt }}</span>
        </div>
        <div class="flex items-center justify-between">
          <span class="text-muted">Attempt Policy</span>
          <span class="text-amber-500 font-medium">1 attempt per Neptun code</span>
        </div>
      </div>

      <p class="text-xs text-muted leading-relaxed">
        Your submission, code snapshots, and chat dialogue have been saved under your pseudonymized participant record. You may now close this window or log out.
      </p>

      <UButton
        block
        color="neutral"
        variant="outline"
        icon="i-lucide-log-out"
        :loading="loggingOut"
        @click="logout"
      >
        Log Out
      </UButton>
    </UCard>
  </div>
</template>
