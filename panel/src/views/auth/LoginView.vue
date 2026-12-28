<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { api } from '@/lib/api'
import { classifyError, type ApiErrorKind } from '@/lib/errors'
import LoginCodeStep from './LoginCodeStep.vue'

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()
const { t, te } = useI18n()

const resetDone = computed(() => route.query.reset === 'ok')

const submitError = ref<string | null>(null)
const errorKind = ref<ApiErrorKind | null>(null)
const turnstile = ref<{ getToken: () => Promise<string | undefined> } | null>(null)
const resending = ref(false)
const resent = ref(false)

const loginSchema = computed(() =>
  toTypedSchema(
    z.object({
      email: z.string().min(1, t('validation.required')).email(t('validation.email')),
      password: z.string().min(1, t('validation.required')),
    }),
  ),
)

const {
  handleSubmit,
  isSubmitting,
  values: formValues,
} = useForm({
  validationSchema: loginSchema,
  initialValues: { email: '', password: '' },
})

/** Kod ekranı, doğru koddan sonra panel açılana kadar yerinde kalır; vazgeçince giriş formu döner. */
const codeStep = ref(authStore.codePending)
watch(
  () => authStore.codePending,
  (pending) => {
    if (pending || !authStore.isAuthenticated) codeStep.value = pending
  },
)

async function openPanel(): Promise<void> {
  const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
  await router.push(redirect.startsWith('/') ? redirect : '/')
}

const onSubmit = handleSubmit(async (values) => {
  submitError.value = null
  errorKind.value = null
  resent.value = false
  try {
    await authStore.login(values, await turnstile.value?.getToken())
    if (!authStore.codePending) await openPanel()
  } catch (err) {
    errorKind.value = classifyError(err)
    const key = `auth.login.errors.${errorKind.value}`
    submitError.value = t(te(key) ? key : 'auth.login.errors.unknown')
  }
})

async function resendConfirmation(): Promise<void> {
  resending.value = true
  resent.value = false
  try {
    await api.auth.resendSignupEmail(formValues.email ?? '', await turnstile.value?.getToken())
    submitError.value = null
    errorKind.value = null
    resent.value = true
  } catch (err) {
    const key = `auth.login.errors.${classifyError(err)}`
    submitError.value = t(te(key) ? key : 'auth.login.errors.unknown')
    errorKind.value = null
  } finally {
    resending.value = false
  }
}

const email = computed(() => formValues.email ?? '')
</script>

<template>
  <LoginCodeStep v-if="codeStep" @done="openPanel" />
  <AuthShell v-else :title="$t('auth.login.title')" :subtitle="$t('auth.login.subtitle')">
    <AlertMessage v-if="resetDone" variant="success">
      {{ $t('auth.login.resetDone') }}
    </AlertMessage>

    <form class="space-y-4" novalidate @submit="onSubmit">
      <FormField
        name="email"
        type="email"
        :label="$t('auth.login.email')"
        placeholder="ornek@eposta.com"
      />
      <FormField
        name="password"
        type="password"
        revealable
        :label="$t('auth.login.password')"
        placeholder="••••••••"
      />
      <div class="-mt-1 text-right">
        <RouterLink
          :to="{ name: 'forgot-password', query: email ? { email } : {} }"
          class="text-primary text-sm hover:underline"
        >
          {{ $t('auth.login.forgot') }}
        </RouterLink>
      </div>

      <TurnstileWidget ref="turnstile" />

      <AlertMessage v-if="resent" variant="success">{{ $t('auth.login.resendSent') }}</AlertMessage>

      <AlertMessage v-if="submitError" variant="error">
        <p>{{ submitError }}</p>
        <button
          v-if="errorKind === 'email_not_confirmed'"
          type="button"
          class="font-medium underline"
          :disabled="resending"
          @click="resendConfirmation"
        >
          {{ $t('auth.login.resendConfirmation') }}
        </button>
      </AlertMessage>

      <Button type="submit" class="w-full font-semibold" :disabled="isSubmitting">
        {{ isSubmitting ? $t('common.loading') : $t('auth.login.submit') }}
      </Button>
    </form>

    <p class="text-muted-foreground text-center text-sm">
      {{ $t('auth.login.noAccount') }}
      <RouterLink :to="{ name: 'signup' }" class="text-primary font-medium hover:underline">
        {{ $t('auth.login.signupLink') }}
      </RouterLink>
    </p>
  </AuthShell>
</template>
