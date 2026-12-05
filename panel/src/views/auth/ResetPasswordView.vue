<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { z } from 'zod'
import { api } from '@/lib/api'
import { classifyError, type ApiErrorKind } from '@/lib/errors'

const MIN_PASSWORD_LENGTH = 8

const route = useRoute()
const router = useRouter()
const { t, te } = useI18n()

// Sayfa açılışında hiçbir istek atılmaz; jeton yalnız Kaydet'te harcanır.
const tokenHash = computed(() =>
  typeof route.query.token_hash === 'string' ? route.query.token_hash : '',
)
const isValidLink = computed(() => tokenHash.value !== '' && route.query.type === 'recovery')

const errorKind = ref<ApiErrorKind | null>(null)
const submitError = computed(() => {
  if (!errorKind.value) return null
  const key = `auth.reset.errors.${errorKind.value}`
  return t(te(key) ? key : 'auth.reset.errors.unknown')
})

const schema = computed(() =>
  toTypedSchema(
    z
      .object({
        password: z
          .string()
          .min(1, t('validation.required'))
          .min(MIN_PASSWORD_LENGTH, t('auth.reset.tooShort')),
        confirm: z.string().min(1, t('validation.required')),
      })
      .refine((v) => v.password === v.confirm, {
        message: t('auth.reset.mismatch'),
        path: ['confirm'],
      }),
  ),
)

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: schema,
  initialValues: { password: '', confirm: '' },
})

// Başarısız ayrılışta bellekteki kurtarma oturumu silinir (başarıda zaten kapatılmıştır).
onBeforeUnmount(() => void api.auth.cancelPasswordReset())

const onSubmit = handleSubmit(async (values) => {
  errorKind.value = null
  try {
    await api.auth.resetPassword(tokenHash.value, values.password)
    await router.push({ name: 'login', query: { reset: 'ok' } })
  } catch (err) {
    errorKind.value = classifyError(err)
  }
})
</script>

<template>
  <AuthShell
    :title="$t('auth.reset.title')"
    :subtitle="isValidLink ? $t('auth.reset.subtitle') : undefined"
  >
    <div v-if="!isValidLink" class="space-y-4 text-center">
      <p role="alert" class="text-destructive text-sm">{{ $t('auth.reset.invalid') }}</p>
      <RouterLink :to="{ name: 'forgot-password' }" class="text-primary text-sm hover:underline">
        {{ $t('auth.reset.requestNew') }}
      </RouterLink>
    </div>

    <form v-else class="space-y-4" novalidate @submit="onSubmit">
      <FormField
        name="password"
        type="password"
        revealable
        :label="$t('auth.reset.password')"
        placeholder="••••••••"
      />
      <FormField
        name="confirm"
        type="password"
        revealable
        :label="$t('auth.reset.confirm')"
        placeholder="••••••••"
      />

      <div v-if="submitError" role="alert" class="space-y-1 text-sm">
        <p class="text-destructive">{{ submitError }}</p>
        <RouterLink
          v-if="errorKind === 'link_expired'"
          :to="{ name: 'forgot-password' }"
          class="text-primary hover:underline"
        >
          {{ $t('auth.reset.requestNew') }}
        </RouterLink>
      </div>

      <Button type="submit" class="w-full font-semibold" :disabled="isSubmitting">
        {{ isSubmitting ? $t('common.loading') : $t('auth.reset.submit') }}
      </Button>
    </form>
  </AuthShell>
</template>
