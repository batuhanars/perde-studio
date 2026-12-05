<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { api } from '@/lib/api'
import { classifyError } from '@/lib/errors'

const route = useRoute()
const { t, te } = useI18n()

const sent = ref(false)
const turnstile = ref<{ getToken: () => Promise<string | undefined> } | null>(null)
const submitError = ref<string | null>(null)

const schema = computed(() =>
  toTypedSchema(
    z.object({
      email: z.string().min(1, t('validation.required')).email(t('validation.email')),
    }),
  ),
)

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: schema,
  initialValues: { email: typeof route.query.email === 'string' ? route.query.email : '' },
})

const onSubmit = handleSubmit(async (values) => {
  submitError.value = null
  try {
    await api.auth.requestPasswordReset(values.email, await turnstile.value?.getToken())
    sent.value = true
  } catch (err) {
    const key = `auth.forgot.errors.${classifyError(err)}`
    submitError.value = t(te(key) ? key : 'auth.forgot.errors.unknown')
  }
})
</script>

<template>
  <AuthShell :title="$t('auth.forgot.title')" :subtitle="$t('auth.forgot.subtitle')">
    <AlertMessage v-if="sent" variant="success">
      {{ $t('auth.forgot.sent') }}
    </AlertMessage>

    <form v-else class="space-y-4" novalidate @submit="onSubmit">
      <FormField
        name="email"
        type="email"
        :label="$t('auth.login.email')"
        placeholder="ornek@eposta.com"
      />

      <TurnstileWidget ref="turnstile" />

      <AlertMessage v-if="submitError" variant="error">{{ submitError }}</AlertMessage>

      <Button type="submit" class="w-full font-semibold" :disabled="isSubmitting">
        {{ isSubmitting ? $t('common.loading') : $t('auth.forgot.submit') }}
      </Button>
    </form>

    <p class="text-center text-sm">
      <RouterLink :to="{ name: 'login' }" class="text-primary hover:underline">
        {{ $t('auth.backToLogin') }}
      </RouterLink>
    </p>
  </AuthShell>
</template>
