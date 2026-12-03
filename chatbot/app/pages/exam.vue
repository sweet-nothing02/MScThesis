<script setup lang="ts">
import { useChat } from '@ai-sdk/vue'
import { DefaultChatTransport } from 'ai'
import { Codemirror } from 'vue-codemirror'
import { cpp } from '@codemirror/lang-cpp'
import { oneDark } from '@codemirror/theme-one-dark'

definePageMeta({
  layout: 'plain'
})

const { user, loggedIn, fetch: refreshSession } = useUserSession()
const { csrf, headerName } = useCsrf()
const toast = useToast()
const colorMode = useColorMode()

// ---------------------------------------------------------
// 1. Server-Synced 60-Minute Timer & 10-Min Idle Telemetry
// ---------------------------------------------------------
const EXAM_DURATION_SEC = 60 * 60
const IDLE_SNAPSHOT_MS = 10 * 60 * 1000

function computeRemainingSeconds(): number {
  if (!user.value?.examStartedAt) return EXAM_DURATION_SEC
  const startedMs = new Date(user.value.examStartedAt).getTime()
  const elapsedSec = Math.max(0, Math.floor((Date.now() - startedMs) / 1000))
  return Math.max(0, EXAM_DURATION_SEC - elapsedSec)
}

const timeRemaining = ref(computeRemainingSeconds())
const lastTelemetryActivityAt = ref(Date.now())
const isSubmitting = ref(false)
let isLoggingIdleSnapshot = false
let timerInterval: any = null

async function captureIdleSnapshotIfNeeded() {
  if (isLoggingIdleSnapshot || timeRemaining.value <= 0 || isSubmitting.value) return
  if (Date.now() - lastTelemetryActivityAt.value < IDLE_SNAPSHOT_MS) return

  isLoggingIdleSnapshot = true
  lastTelemetryActivityAt.value = Date.now()
  try {
    await $fetch('/api/telemetry/snapshot', {
      method: 'POST',
      headers: { [headerName]: csrf },
      body: {
        code: code.value,
        chatId: chatId.value,
        taskId: currentTaskId.value,
        trigger: 'idle_10m'
      }
    })
  } catch (err) {
    console.warn('Idle telemetry snapshot failed:', err)
  } finally {
    isLoggingIdleSnapshot = false
  }
}

async function submitExam(auto = false) {
  if (isSubmitting.value) return
  isSubmitting.value = true
  if (timerInterval) clearInterval(timerInterval)

  try {
    await $fetch('/api/exam/submit', {
      method: 'POST',
      headers: { [headerName]: csrf },
      body: {
        code: code.value,
        chatId: chatId.value,
        taskId: currentTaskId.value
      }
    })

    await refreshSession()
    toast.add({
      title: auto ? 'Time Expired — Assessment Submitted' : 'Assessment Submitted',
      description: 'Your final code and session have been recorded.',
      color: auto ? 'warning' : 'success'
    })
    await navigateTo('/completed')
  } catch (err: any) {
    toast.add({
      title: 'Submission Failed',
      description: err?.data?.statusMessage || err?.message || 'Please try again.',
      color: 'error'
    })
    isSubmitting.value = false
  }
}

function handlePageHide() {
  if (isSubmitting.value || user.value?.role !== 'student' || !user.value?.examStartedAt || user.value?.examSubmittedAt) {
    return
  }
  void fetch('/api/telemetry/snapshot', {
    method: 'POST',
    keepalive: true,
    headers: {
      'Content-Type': 'application/json',
      [headerName]: csrf
    },
    body: JSON.stringify({
      code: code.value,
      chatId: chatId.value,
      taskId: currentTaskId.value,
      trigger: 'tab_close'
    })
  })
}

// ---------------------------------------------------------
// 2. Resizable Split Panes
// ---------------------------------------------------------
const splitContainerRef = ref<HTMLElement | null>(null)
const rightPaneRef = ref<HTMLElement | null>(null)
const leftPanePercent = ref(50)
const consoleHeightPx = ref(240)
const isDraggingSplit = ref(false)

function startHorizontalResize(event: PointerEvent) {
  event.preventDefault()
  isDraggingSplit.value = true

  const onMove = (e: PointerEvent) => {
    const container = splitContainerRef.value
    if (!container) return
    const rect = container.getBoundingClientRect()
    const pct = ((e.clientX - rect.left) / rect.width) * 100
    leftPanePercent.value = Math.min(75, Math.max(25, pct))
  }

  const onUp = () => {
    isDraggingSplit.value = false
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

function startVerticalResize(event: PointerEvent) {
  event.preventDefault()
  isDraggingSplit.value = true

  const onMove = (e: PointerEvent) => {
    const rightPane = rightPaneRef.value
    if (!rightPane) return
    const rect = rightPane.getBoundingClientRect()
    const newHeight = rect.bottom - e.clientY
    const maxAllowed = Math.max(180, rect.height - 140)
    consoleHeightPx.value = Math.min(maxAllowed, Math.max(120, newHeight))
  }

  const onUp = () => {
    isDraggingSplit.value = false
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }

  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

onMounted(() => {
  if (!loggedIn.value || !user.value) {
    navigateTo('/login')
    return
  }
  if (user.value.role === 'student') {
    if (!user.value.consentGiven) {
      navigateTo('/consent')
      return
    }
    if (user.value.examSubmittedAt) {
      navigateTo('/completed')
      return
    }
    if (!user.value.examStartedAt) {
      navigateTo('/instructions')
      return
    }
  }

  window.addEventListener('pagehide', handlePageHide)

  timeRemaining.value = computeRemainingSeconds()
  lastTelemetryActivityAt.value = Date.now()

  if (timeRemaining.value <= 0 && user.value.role === 'student') {
    void submitExam(true)
    return
  }

  timerInterval = setInterval(() => {
    timeRemaining.value = computeRemainingSeconds()
    if (timeRemaining.value > 0) {
      void captureIdleSnapshotIfNeeded()
    } else {
      clearInterval(timerInterval)
      if (user.value?.role === 'student') {
        void submitExam(true)
      }
    }
  }, 1000)
})

onUnmounted(() => {
  window.removeEventListener('pagehide', handlePageHide)
  if (timerInterval) clearInterval(timerInterval)
})

const formattedTime = computed(() => {
  const m = Math.floor(timeRemaining.value / 60)
  const s = timeRemaining.value % 60
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`
})

// ---------------------------------------------------------
// 3. Dynamic Task & Code State
// ---------------------------------------------------------
const route = useRoute()
const requestedDemoTask = typeof route.query.task === 'string' && user.value?.role === 'instructor'
  ? route.query.task
  : null

const rawTaskId = requestedDemoTask || user.value?.assessmentTaskId || 'dynamic_array'
const currentTaskId = ref(rawTaskId === 'phonebook' ? 'dynamic_array' : rawTaskId)
const { data: taskData } = await useFetch(`/api/tasks?id=${currentTaskId.value}`)

const task = computed(() => taskData.value || {
  title: 'Dynamic Array (Demo Task)',
  difficulty: 'Medium',
  timeLimit: '60 mins',
  functionSignature: 'int* push_back(int* arr, int* size, int* capacity, int value);',
  description: 'Demo Task: Implement a dynamically resizing integer array in C.',
  constraints: ['Initial capacity >= 1', 'Check realloc() for NULL before overwriting arr'],
  sampleInput: 'push_back(arr, &size, &capacity, 30)',
  sampleOutput: 'capacity = 4, size = 3'
})

const code = ref(taskData.value?.starterCode || '')
const cmExtensions = computed(() =>
  colorMode.value === 'dark' ? [cpp(), oneDark] : [cpp()]
)

// ---------------------------------------------------------
// 4. Judge0 Test Execution & Telemetry
// ---------------------------------------------------------
const isRunningTests = ref(false)
const activeConsoleTab = ref<'testcases' | 'compiler'>('testcases')
const testResults = ref<any[]>([])
const compilerOutput = ref('Click "Run Tests" to compile and run your code against unit tests.')

async function runTests() {
  lastTelemetryActivityAt.value = Date.now()
  isRunningTests.value = true
  compilerOutput.value = 'Compiling via GCC...'

  try {
    const res: any = await $fetch('/api/run-tests', {
      method: 'POST',
      headers: { [headerName]: csrf },
      body: {
        code: code.value,
        chatId: chatId.value,
        taskId: currentTaskId.value
      }
    })

    testResults.value = res.tests
    compilerOutput.value = res.compilerOutput

    if (res.compileSuccess) {
      toast.add({
        title: `Tests Executed (${res.testsPassed}/${res.testsTotal} Passed)`,
        color: res.testsPassed === res.testsTotal ? 'success' : 'warning'
      })
    } else {
      activeConsoleTab.value = 'compiler'
      toast.add({
        title: 'Compilation Error',
        description: 'See compiler output tab below.',
        color: 'error'
      })
    }
  } catch (err: any) {
    toast.add({
      title: 'Execution Failed',
      description: err?.data?.statusMessage || 'Service error',
      color: 'error'
    })
  } finally {
    isRunningTests.value = false
  }
}

// ---------------------------------------------------------
// 5. Socratic AI Chat with MessageContent & Streaming Animations
// ---------------------------------------------------------
const activeLeftTab = ref<'problem' | 'tutor'>('problem')
const chatId = ref(`exam-${user.value?.participantId || user.value?.id || 'session'}`)

const { messages, status, sendMessage } = useChat({
  id: chatId.value,
  initialMessages: [
    {
      id: 'welcome',
      role: 'assistant',
      parts: [
        {
          type: 'text',
          text: `Hello! I am your Socratic tutor for this task. I won't provide direct code solutions, but you can ask me to clarify pointer dereferencing, \`realloc()\` edge cases, or compiler diagnostics.`
        }
      ]
    }
  ],
  transport: new DefaultChatTransport({
    api: `/api/chats/${chatId.value}`,
    headers: { [headerName]: csrf },
    body: () => ({
      currentCode: code.value,
      taskTitle: task.value.title,
      taskId: currentTaskId.value
    })
  })
})

const chatInput = ref('')

function handleSendMessage() {
  if (!chatInput.value.trim() || status.value === 'streaming') return
  lastTelemetryActivityAt.value = Date.now()
  sendMessage({
    role: 'user',
    parts: [{ type: 'text', text: chatInput.value }]
  })
  chatInput.value = ''
}
</script>

<template>
  <div
    class="h-[calc(100vh-4rem)] w-full flex flex-col bg-neutral-100 dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 font-sans overflow-hidden"
    :class="{ 'select-none': isDraggingSplit }"
  >
    <!-- 1. Assessment Top Bar -->
    <header class="h-12 border-b border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900/90 px-4 flex items-center justify-between shrink-0">
      <div class="flex items-center gap-3 min-w-0">
        <div class="flex items-center gap-2 font-mono font-bold text-sm text-emerald-600 dark:text-emerald-400 shrink-0">
          <UIcon name="i-lucide-code-2" class="size-4" />
          <span>MSc C Assessment</span>
        </div>
        <span class="text-neutral-400 dark:text-neutral-600">/</span>
        <span class="text-xs text-neutral-700 dark:text-neutral-300 font-medium truncate max-w-xs">{{ task.title }}</span>
      </div>

      <!-- Center Timer -->
      <div class="flex items-center gap-2 px-3 py-1 rounded bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 font-mono text-xs shrink-0">
        <UIcon name="i-lucide-clock" :class="timeRemaining < 600 ? 'text-rose-500 dark:text-rose-400 animate-pulse' : 'text-neutral-500 dark:text-neutral-400'" class="size-3.5" />
        <span :class="timeRemaining < 600 ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-neutral-800 dark:text-neutral-200'">{{ formattedTime }}</span>
      </div>

      <!-- Right Student Badge & Submit -->
      <div class="flex items-center gap-2.5 shrink-0">
        <span v-if="user?.participantId" class="text-xs font-mono bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30 px-2 py-0.5 rounded">
          {{ user.participantId }}
        </span>
        <UButton size="xs" color="neutral" variant="outline" label="Instructions" to="/instructions" />
        <UButton
          v-if="user?.role === 'student'"
          size="xs"
          color="success"
          icon="i-lucide-send"
          label="Submit Assessment"
          :loading="isSubmitting"
          @click="submitExam(false)"
        />
      </div>
    </header>

    <!-- 2. Resizable Dual-Pane Workspace -->
    <div ref="splitContainerRef" class="flex-1 flex min-h-0 overflow-hidden">
      <!-- LEFT PANE: Problem Statement & Socratic Tutor -->
      <div
        class="flex flex-col min-w-0 min-h-0 bg-white dark:bg-neutral-900/50"
        :style="{ width: `${leftPanePercent}%` }"
      >
        <!-- Tabs -->
        <div class="flex border-b border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 px-2 shrink-0">
          <button
            class="px-4 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 cursor-pointer"
            :class="activeLeftTab === 'problem'
              ? 'border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-neutral-800/40'
              : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'"
            @click="activeLeftTab = 'problem'"
          >
            <UIcon name="i-lucide-file-text" class="size-3.5" />
            Problem Description
          </button>
          <button
            class="px-4 py-2 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 cursor-pointer"
            :class="activeLeftTab === 'tutor'
              ? 'border-emerald-600 dark:border-emerald-500 text-emerald-700 dark:text-emerald-400 bg-neutral-50 dark:bg-neutral-800/40'
              : 'border-transparent text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'"
            @click="activeLeftTab = 'tutor'"
          >
            <UIcon name="i-lucide-sparkles" class="size-3.5 text-amber-500 dark:text-amber-400" />
            Socratic AI Tutor
            <span class="size-2 rounded-full bg-emerald-500 animate-pulse" />
          </button>
        </div>

        <!-- Problem Tab Content -->
        <div v-show="activeLeftTab === 'problem'" class="flex-1 overflow-y-auto p-6 space-y-6 text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed bg-white dark:bg-transparent">
          <div>
            <h2 class="text-xl font-bold text-neutral-900 dark:text-white mb-2">{{ task.title }}</h2>
            <div class="flex items-center gap-2 text-xs text-neutral-600 dark:text-neutral-400">
              <span class="px-2 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-400 font-semibold border border-amber-500/30">{{ task.difficulty }}</span>
              <span>Time: {{ task.timeLimit }}</span>
            </div>
          </div>
          <p>{{ task.description }}</p>
          <h3 class="font-semibold text-xs tracking-wider uppercase text-neutral-500 dark:text-neutral-400">Signature</h3>
          <pre class="bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 p-3 rounded text-xs font-mono text-emerald-700 dark:text-emerald-400 overflow-x-auto">{{ task.functionSignature }}</pre>
          <h3 class="font-semibold text-xs tracking-wider uppercase text-neutral-500 dark:text-neutral-400">Constraints</h3>
          <ul class="list-disc pl-5 space-y-1 text-xs">
            <li v-for="(c, i) in task.constraints" :key="i">{{ c }}</li>
          </ul>
        </div>

        <!-- Socratic Tutor Tab Content -->
        <div v-show="activeLeftTab === 'tutor'" class="flex-1 flex flex-col min-h-0 overflow-hidden bg-neutral-50 dark:bg-neutral-950">
          <div class="flex-1 overflow-y-auto p-4 space-y-4">
            <div v-for="m in messages" :key="m.id" class="flex flex-col gap-1">
              <div class="text-[10px] font-semibold tracking-wide uppercase" :class="m.role === 'user' ? 'text-emerald-600 dark:text-emerald-400 text-right' : 'text-neutral-500'">
                {{ m.role === 'user' ? 'You' : 'Socratic Tutor' }}
              </div>
              <div
                :class="m.role === 'user'
                  ? 'bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 p-3 rounded-lg text-xs shadow-xs'
                  : 'bg-neutral-50 dark:bg-neutral-950 text-xs'"
              >
                <ChatMessageContent :message="m" />
              </div>
            </div>
            <ChatIndicator v-if="status === 'streaming'" />
          </div>

          <!-- Chat Input -->
          <div class="p-3 border-t border-neutral-200 dark:border-neutral-800 bg-neutral-100 dark:bg-neutral-900 shrink-0">
            <div class="flex gap-2">
              <UInput
                v-model="chatInput"
                placeholder="Ask about pointer logic, realloc, or compiler errors..."
                class="flex-1"
                size="sm"
                @keydown.enter.prevent="handleSendMessage"
              />
              <UButton icon="i-lucide-send" color="primary" size="sm" :loading="status === 'streaming'" @click="handleSendMessage" />
            </div>
          </div>
        </div>
      </div>

      <!-- HORIZONTAL RESIZE HANDLE -->
      <div
        role="separator"
        aria-orientation="vertical"
        title="Drag to resize panes"
        class="w-1.5 shrink-0 cursor-col-resize bg-neutral-200 hover:bg-emerald-500/70 dark:bg-neutral-800 dark:hover:bg-emerald-500/70 transition-colors flex items-center justify-center group"
        @pointerdown="startHorizontalResize"
      >
        <div class="w-0.5 h-8 rounded-full bg-neutral-400/70 dark:bg-neutral-600 group-hover:bg-white" />
      </div>

      <!-- RIGHT PANE: CodeMirror Editor & Test Console -->
      <div
        ref="rightPaneRef"
        class="flex-1 flex flex-col min-w-0 min-h-0 bg-slate-200/70 dark:bg-neutral-950"
      >
        <!-- Editor Bar -->
        <div class="h-9 border-b border-neutral-300 dark:border-neutral-800 bg-neutral-200/80 dark:bg-neutral-900 px-4 flex items-center justify-between shrink-0">
          <div class="flex items-center gap-2 text-xs font-mono text-neutral-700 dark:text-neutral-400">
            <UIcon name="i-lucide-file-code" class="size-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>solution.c</span>
          </div>
          <span class="text-[11px] text-neutral-500 font-mono">GCC 9.2.0</span>
        </div>

        <!-- CodeMirror Editor Area (slightly darker slate surface in light mode) -->
        <div class="flex-1 relative overflow-auto bg-[#e9edf3] dark:bg-neutral-950 text-xs exam-editor-light">
          <ClientOnly>
            <Codemirror
              v-model="code"
              placeholder="Write your C solution here..."
              :style="{ height: '100%', fontSize: '13px' }"
              :autofocus="true"
              :indent-with-tab="true"
              :tab-size="4"
              :extensions="cmExtensions"
            />
          </ClientOnly>
        </div>

        <!-- VERTICAL RESIZE HANDLE -->
        <div
          role="separator"
          aria-orientation="horizontal"
          title="Drag to resize console"
          class="h-1.5 shrink-0 cursor-row-resize bg-neutral-300 hover:bg-emerald-500/70 dark:bg-neutral-800 dark:hover:bg-emerald-500/70 transition-colors flex items-center justify-center group"
          @pointerdown="startVerticalResize"
        >
          <div class="h-0.5 w-10 rounded-full bg-neutral-500/60 dark:bg-neutral-600 group-hover:bg-white" />
        </div>

        <!-- BOTTOM CONSOLE: Test Cases & Compiler Output -->
        <div
          class="bg-neutral-100 dark:bg-neutral-900 flex flex-col shrink-0 min-h-0"
          :style="{ height: `${consoleHeightPx}px` }"
        >
          <div class="h-9 border-b border-neutral-200 dark:border-neutral-800 px-3 flex items-center justify-between shrink-0">
            <div class="flex items-center gap-2">
              <button
                class="px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer"
                :class="activeConsoleTab === 'testcases'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'"
                @click="activeConsoleTab = 'testcases'"
              >
                Test Cases ({{ testResults.filter(t => t.passed).length }}/{{ testResults.length }})
              </button>
              <button
                class="px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer"
                :class="activeConsoleTab === 'compiler'
                  ? 'bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white shadow-xs'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-200'"
                @click="activeConsoleTab = 'compiler'"
              >
                Compiler Output
              </button>
            </div>

            <!-- Run Tests Button -->
            <UButton
              size="xs"
              color="primary"
              icon="i-lucide-play"
              label="Run Tests"
              :loading="isRunningTests"
              @click="runTests"
            />
          </div>

          <!-- Console Views -->
          <div class="flex-1 overflow-y-auto p-4 font-mono text-xs bg-neutral-50 dark:bg-neutral-950/40">
            <div v-show="activeConsoleTab === 'testcases'" class="space-y-2">
              <div v-if="testResults.length === 0" class="text-neutral-500 italic">
                Click "Run Tests" to execute unit tests.
              </div>
              <div
                v-for="test in testResults"
                :key="test.id"
                class="p-2.5 rounded border flex items-start justify-between"
                :class="test.passed
                  ? 'bg-emerald-50 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40 text-emerald-800 dark:text-emerald-300'
                  : 'bg-rose-50 dark:bg-rose-950/20 border-rose-200 dark:border-rose-800/40 text-rose-800 dark:text-rose-300'"
              >
                <div>
                  <div class="flex items-center gap-2 font-semibold">
                    <UIcon :name="test.passed ? 'i-lucide-check' : 'i-lucide-x'" class="size-3.5" />
                    <span>Test {{ test.id }}: {{ test.name }}</span>
                  </div>
                  <div v-if="!test.passed" class="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{{ test.detail }}</div>
                </div>
                <span
                  class="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
                  :class="test.passed
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                    : 'bg-rose-500/15 text-rose-700 dark:text-rose-400'"
                >
                  {{ test.passed ? 'Passed' : 'Failed' }}
                </span>
              </div>
            </div>

            <div v-show="activeConsoleTab === 'compiler'">
              <pre class="text-neutral-800 dark:text-neutral-300 leading-relaxed whitespace-pre-wrap">{{ compilerOutput }}</pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
