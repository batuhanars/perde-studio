<script setup lang="ts">
import { api } from '@/lib/api'
import { LEGAL_DOCUMENTS } from '@/lib/legal'
import { digitsOnly } from '@/lib/phone'
import { classifyError, type ApiErrorKind } from '@/lib/errors'
import type { SignupDraft } from '@/types/signup'
import SignupSent from './components/SignupSent.vue'
import SignupStepCompany from './components/SignupStepCompany.vue'
import SignupStepConsent from './components/SignupStepConsent.vue'
import SignupStepPerson from './components/SignupStepPerson.vue'
import SignupStepper from './components/SignupStepper.vue'

const step = ref(1)
const sentTo = ref<string | null>(null)
const submitting = ref(false)
const errorKind = ref<ApiErrorKind | null>(null)

const draft = reactive<SignupDraft>({
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirm: '',
  companyName: '',
  companyPhone: '',
  city: '',
})

function advance(values: Partial<SignupDraft>): void {
  Object.assign(draft, values)
  step.value += 1
}

function goBack(values?: Partial<SignupDraft>): void {
  if (values) Object.assign(draft, values)
  errorKind.value = null
  step.value -= 1
}

async function submit(captchaToken: string | undefined): Promise<void> {
  submitting.value = true
  errorKind.value = null
  try {
    const email = draft.email.trim()
    await api.auth.signUp(
      {
        email,
        password: draft.password,
        fullName: draft.fullName.trim(),
        phone: digitsOnly(draft.phone),
        companyName: draft.companyName.trim(),
        companyPhone: digitsOnly(draft.companyPhone),
        city: draft.city,
        kvkkVersion: LEGAL_DOCUMENTS.kvkk.version,
        termsVersion: LEGAL_DOCUMENTS.terms.version,
        acceptedAt: new Date().toISOString(),
      },
      captchaToken,
    )
    sentTo.value = email
  } catch (err) {
    errorKind.value = classifyError(err)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <AuthShell
    :title="sentTo ? $t('signup.sent.title') : $t('signup.title')"
    :subtitle="sentTo ? undefined : $t('signup.subtitle')"
  >
    <SignupSent v-if="sentTo" :email="sentTo" />

    <template v-else>
      <SignupStepper :current="step" />
      <SignupStepPerson v-if="step === 1" :draft="draft" @next="advance" />
      <SignupStepCompany v-else-if="step === 2" :draft="draft" @next="advance" @back="goBack" />
      <SignupStepConsent
        v-else
        :submitting="submitting"
        :error-kind="errorKind"
        @submit="submit"
        @back="goBack()"
      />
    </template>

    <p class="text-muted-foreground text-center text-sm">
      {{ $t('signup.hasAccount') }}
      <RouterLink :to="{ name: 'login' }" class="text-primary font-medium hover:underline">
        {{ $t('signup.loginLink') }}
      </RouterLink>
    </p>
  </AuthShell>
</template>
