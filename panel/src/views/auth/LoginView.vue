<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { classifyError } from '@/lib/errors'

const authStore = useAuthStore()
const router = useRouter()
const route = useRoute()
const { t, te } = useI18n()

const resetDone = computed(() => route.query.reset === 'ok')

const submitError = ref<string | null>(null)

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

const onSubmit = handleSubmit(async (values) => {
  submitError.value = null
  try {
    await authStore.login(values)
    const redirect = typeof route.query.redirect === 'string' ? route.query.redirect : '/'
    await router.push(redirect.startsWith('/') ? redirect : '/')
  } catch (err) {
    const key = `auth.login.errors.${classifyError(err)}`
    submitError.value = t(te(key) ? key : 'auth.login.errors.unknown')
  }
})

const email = computed(() => formValues.email ?? '')
</script>

<template>
  <AuthShell :title="$t('auth.login.title')" :subtitle="$t('auth.login.subtitle')">
    <p
      v-if="resetDone"
      role="status"
      class="border-border bg-secondary text-secondary-foreground rounded-md border px-3 py-2 text-sm"
    >
      {{ $t('auth.login.resetDone') }}
    </p>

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

      <p v-if="submitError" role="alert" class="text-destructive text-sm">{{ submitError }}</p>

      <Button type="submit" class="w-full font-semibold" :disabled="isSubmitting">
        {{ isSubmitting ? $t('common.loading') : $t('auth.login.submit') }}
      </Button>
    </form>
  </AuthShell>
</template>
