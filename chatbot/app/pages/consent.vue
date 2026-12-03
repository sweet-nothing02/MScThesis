<script setup lang="ts">
definePageMeta({
  layout: 'plain'
})

const { user, loggedIn, fetch: refreshSession } = useUserSession()
const { csrf, headerName } = useCsrf()

const mandatoryConsent = ref(false)
const examGradeConsent = ref(false)
const showFullPrivacyNotice = ref(false)
const loading = ref(false)
const error = ref('')

// If user already gave consent or is instructor, redirect
onMounted(() => {
  if (loggedIn.value && user.value) {
    if (user.value.role === 'instructor') {
      navigateTo('/instructor')
    } else if (user.value.consentGiven) {
      navigateTo('/instructions')
    }
  } else if (!loggedIn.value) {
    navigateTo('/login')
  }
})

async function acceptConsent() {
  if (!mandatoryConsent.value) {
    error.value = 'You must check the mandatory consent box to participate in the study.'
    return
  }

  error.value = ''
  loading.value = true
  try {
    await $fetch('/api/auth/consent', {
      method: 'POST',
      headers: { [headerName]: csrf },
      body: {
        examGradeConsent: examGradeConsent.value
      }
    })

    await refreshSession()
    await navigateTo('/instructions')
  } catch (err: any) {
    error.value = err?.data?.statusMessage || err?.message || 'Failed to submit consent. Please try again.'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex-1 max-w-4xl mx-auto w-full px-4 sm:px-6 py-8 sm:py-12 space-y-6">
    <!-- Header -->
    <div class="space-y-3 text-center sm:text-left">
      <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
        <UIcon name="i-lucide-shield-check" class="size-4" />
        ELTE Research Ethics & GDPR Consent
      </div>
      <h1 class="text-2xl sm:text-3xl font-extrabold tracking-tight text-highlighted">
        Participant Information, Privacy Notice & Consent Form
      </h1>
      <p class="text-sm text-muted">
        Study: <span class="font-semibold text-highlighted">Grading the Grader: Can a RAG-Based Socratic AI Validly Measure What Students Understand?</span>
      </p>
      <p class="text-xs text-muted">
        Eötvös Loránd University (ELTE), Faculty of Informatics — Department of Media and Educational Technology
      </p>
      <div v-if="user?.participantId" class="pt-1">
        <span class="text-xs text-muted">Pseudonymized Participant ID:</span>
        <span class="ms-2 px-2 py-0.5 rounded font-mono text-xs font-semibold bg-neutral-200 dark:bg-neutral-800 text-highlighted">
          {{ user.participantId }}
        </span>
      </div>
    </div>

    <!-- Main Consent Content Card -->
    <UCard class="bg-white dark:bg-neutral-900 shadow-lg ring-1 ring-neutral-200 dark:ring-neutral-800">
      <div class="space-y-6 text-sm leading-relaxed text-neutral-700 dark:text-neutral-300">
        <!-- Section 1: Research Team & Data Controller -->
        <div class="space-y-2">
          <h2 class="text-sm font-bold uppercase tracking-wider text-highlighted flex items-center gap-2">
            <UIcon name="i-lucide-users" class="size-4 text-primary" />
            1. Research Team & Data Controller
          </h2>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm bg-neutral-100/70 dark:bg-neutral-900/60 p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800">
            <div>
              <span class="text-muted block text-xs">MSc Student Researcher</span>
              <span class="font-semibold text-highlighted">Abdrashid Kemran</span>
              <span class="block text-xs text-muted">gr0lns@inf.elte.hu</span>
            </div>
            <div>
              <span class="text-muted block text-xs">Principal Investigator (PI) & Supervisor</span>
              <span class="font-semibold text-highlighted">Dr. Mzwri Kovan</span>
              <span class="block text-xs text-muted">kovan@inf.elte.hu</span>
            </div>
            <div>
              <span class="text-muted block text-xs">Course Lecturer</span>
              <span class="font-semibold text-highlighted">Brunner Tibor</span>
              <span class="block text-xs text-muted">Faculty of Informatics, ELTE</span>
            </div>
            <div>
              <span class="text-muted block text-xs">Data Controller</span>
              <span class="font-semibold text-highlighted">Dr. Turcsányi-Szabó Márta</span>
              <span class="block text-xs text-muted">tszmarta@inf.elte.hu · Dept. of Media & Educational Informatics, 1137 Budapest, Pázmány Péter stny. 1/C</span>
            </div>
          </div>
        </div>

        <!-- Section 2: Purpose & Procedure -->
        <div class="space-y-1.5">
          <h2 class="text-sm font-bold uppercase tracking-wider text-highlighted flex items-center gap-2">
            <UIcon name="i-lucide-book-open" class="size-4 text-primary" />
            2. Purpose & Study Procedure
          </h2>
          <p>
            The aim of this study is to examine how validly an AI chatbot can assess students' understanding of C programming concepts from their conversation. You will work online for about <strong>60 minutes</strong> on a short C programming task and may ask the AI chatbot for Socratic hints (expected 5–10 questions), followed by an optional ~3-minute self-assessment questionnaire.
          </p>
          <p class="text-xs sm:text-sm text-muted">
            The AI's assessment is used <strong>strictly for research</strong> and has <strong>no effect on your course grades</strong>. Earning the course bonus does not depend on the AI's assessment, and an alternative way to earn it is available. Please <strong>do not type personal information</strong> (such as your name) into the chat.
          </p>
        </div>

        <!-- Section 3: Data Collected & Pseudonymization -->
        <div class="space-y-1.5">
          <h2 class="text-sm font-bold uppercase tracking-wider text-highlighted flex items-center gap-2">
            <UIcon name="i-lucide-lock" class="size-4 text-primary" />
            3. Data Collected, Pseudonymization & Retention (GDPR)
          </h2>
          <ul class="list-disc list-inside space-y-1.5 pl-1 text-xs sm:text-sm">
            <li>
              <strong>Pseudonymization Guaranteed:</strong> Your Neptun code is the only identifier collected. It is stored separately from your research data, and your conversations, code snapshots, test results, and questionnaire answers are stored under a random participant code. Your Neptun code is <strong>never sent to the AI provider</strong>.
            </li>
            <li>
              <strong>Collected Data:</strong> Your consent record and timestamp, chat dialogue transcripts, C code snapshots and automated test outcomes, optional self-assessment responses, and—only if you give optional permission below—your later course exam grade matched via your Neptun code.
            </li>
            <li>
              <strong>Data Processors & Transfers:</strong> Technical service providers are <strong>Vercel Inc.</strong> (web hosting), <strong>Turso</strong> (EU-region database), and <strong>Google</strong> (Gemini API under paid-tier terms, under which your text is not used to improve Google's products). Independent expert raters receive only pseudonymised transcripts (no Neptun code).
            </li>
            <li>
              <strong>Retention Period:</strong> Pseudonymised data and consent records are stored until the thesis is completed and evaluated, no longer than <strong>July 10, 2027</strong>. Thereafter, the key linking your Neptun code to your data and consent records are destroyed, and only the anonymised dataset is kept for scientific research.
            </li>
          </ul>
        </div>

        <!-- Section 4: Voluntary Participation & Rights -->
        <div class="space-y-1.5">
          <h2 class="text-sm font-bold uppercase tracking-wider text-highlighted flex items-center gap-2">
            <UIcon name="i-lucide-scale" class="size-4 text-primary" />
            4. Voluntary Participation, Withdrawal & Your Rights
          </h2>
          <p class="text-xs sm:text-sm">
            Participation is completely voluntary (legal basis: GDPR Art. 6(1)(a) consent). You may withdraw your consent at any time without giving reasons and without any negative consequences by emailing <strong>gr0lns@inf.elte.hu</strong> (withdrawal and erasure of your linked data is possible until July 10, 2027, when the linking key is destroyed).
          </p>

          <!-- Collapsible Full Privacy Notice -->
          <div class="pt-1">
            <button
              type="button"
              class="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline cursor-pointer"
              @click="showFullPrivacyNotice = !showFullPrivacyNotice"
            >
              <UIcon :name="showFullPrivacyNotice ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" class="size-4" />
              {{ showFullPrivacyNotice ? 'Hide full GDPR rights & legal remedies' : 'Read full GDPR rights & legal remedies (Privacy Notice)' }}
            </button>

            <div
              v-if="showFullPrivacyNotice"
              class="mt-3 p-4 rounded-lg bg-neutral-100/70 dark:bg-neutral-900/70 border border-neutral-200 dark:border-neutral-800 space-y-2.5 text-xs text-neutral-600 dark:text-neutral-300"
            >
              <p>
                <strong>Your GDPR Rights (Articles 12–22):</strong> You have the right to transparent information, right of access to your personal data, right to rectification, right to erasure ("right to be forgotten"), right to restriction of processing, notification obligation, right to data portability, right to object, and rights related to automated decision-making (the AI score is used solely for research and has no legal or grading effect on you).
              </p>
              <p>
                <strong>Data Transfers to Third Countries:</strong> Vercel Inc., Turso, and Google are US-based providers (the research database is located in the EU). Transfers rely on the EU–U.S. Data Privacy Framework adequacy decision and/or Standard Contractual Clauses.
              </p>
              <p>
                <strong>Data Protection Officer & Legal Remedies:</strong> If you have questions or wish to seek legal remedy, you may contact the ELTE Data Protection Officer (Office of Data Protection and Strategic Processing, 1053 Budapest, Ferenciek tere 6. III. emelet; Tel.: +36-1-411-6500 / 2855; Email: <strong>adatvedelem@rk.elte.hu</strong>), file a complaint with the Hungarian National Authority for Data Protection and Freedom of Information (<strong>NAIH</strong>, 1363 Budapest, Pf. 9., www.naih.hu, +36-1-391-1400), or seek judicial remedy at the competent Regional Court.
              </p>
            </div>
          </div>
        </div>

        <!-- Consent Choices -->
        <div class="pt-4 border-t border-neutral-200 dark:border-neutral-800 space-y-4">
          <h2 class="text-sm font-bold uppercase tracking-wider text-highlighted">
            Consent Declarations
          </h2>

          <!-- Mandatory Consent -->
          <div class="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40">
            <UCheckbox
              v-model="mandatoryConsent"
              required
              color="primary"
            >
              <template #label>
                <span class="text-xs sm:text-sm font-medium text-highlighted">
                  <span class="text-red-500 font-bold me-1">*</span>
                  I consent
                </span>
                <span class="block text-xs text-muted mt-0.5 font-normal">
                  I declare that I am over 18 years of age, I have read and understood the participant information and Privacy Notice above, and I voluntarily consent to participate in this study and to the processing of my pseudonymised data (pseudonymization is guaranteed).
                </span>
              </template>
            </UCheckbox>
          </div>

          <!-- Optional Exam Grade Consent -->
          <div class="p-3.5 rounded-lg border border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-900/40">
            <UCheckbox
              v-model="examGradeConsent"
              color="primary"
            >
              <template #label>
                <span class="text-xs sm:text-sm font-medium text-highlighted">
                  I give my permission to use my later exam's grade for analysis <span class="text-xs font-normal text-muted">(Optional)</span>
                </span>
                <span class="block text-xs text-muted mt-0.5 font-normal">
                  If checked, the course lecturer may provide your final course exam grade to the Principal Investigator to be matched via your Neptun code and pseudonymised alongside your task data for research analysis. Pseudonymization is guaranteed, and declining this option will not prevent you from participating.
                </span>
              </template>
            </UCheckbox>
          </div>
        </div>

        <!-- Error notice if any -->
        <div v-if="error" class="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs flex items-center gap-2">
          <UIcon name="i-lucide-alert-circle" class="size-4 shrink-0" />
          <span>{{ error }}</span>
        </div>

        <!-- Action Area -->
        <div class="pt-4 border-t border-neutral-200 dark:border-neutral-800 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div class="text-xs text-muted text-center sm:text-left">
            <span class="text-red-500 font-bold">*</span> Mandatory consent is required to proceed to the task instructions.
          </div>

          <UButton
            size="xl"
            color="primary"
            :loading="loading"
            :disabled="!mandatoryConsent"
            icon="i-lucide-check-circle"
            class="w-full sm:w-auto px-8 font-semibold shadow-md"
            @click="acceptConsent"
          >
            Accept & Continue
          </UButton>
        </div>
      </div>
    </UCard>
  </div>
</template>
