<script setup lang="ts">
import { useForm } from 'vee-validate'
import { toTypedSchema } from '@vee-validate/zod'
import { api } from '@/lib/api'
import { classifyError, type ApiErrorKind } from '@/lib/errors'
import { newPasswordSchema } from '@/lib/passwordRule'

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

const schema = computed(() => toTypedSchema(newPasswordSchema(t)))

// İkinci adımı olan hesap: sunucu ilk denemede ister, alan o zaman görünür.
const needsCode = ref(false)
const code = ref('')

const { handleSubmit, isSubmitting } = useForm({
  validationSchema: schema,
  initialValues: { password: '', confirm: '' },
})

// Başarısız ayrılışta bellekteki kurtarma oturumu silinir (başarıda zaten kapatılmıştır).
onBeforeUnmount(() => void api.auth.cancelPasswordReset())

const onSubmit = handleSubmit(async (values) => {
  errorKind.value = null
  try {
    await api.auth.resetPassword(
      tokenHash.value,
      values.password,
      needsCode.value ? code.value.replace(/\s/g, '') : undefined,
    )
    await router.push({ name: 'login', query: { reset: 'ok' } })
  } catch (err) {
    errorKind.value = classifyError(err)
    if (errorKind.value === 'code_required') needsCode.value = true
  }
})
</script>

<template>
  <AuthShell
    :title="$t('auth.reset.title')"
    :subtitle="isValidLink ? $t('auth.reset.subtitle') : undefined"
  >
    <div v-if="!isValidLink" class="space-y-4 text-center">
      <AlertMessage variant="error" class="text-left">{{ $t('auth.reset.invalid') }}</AlertMessage>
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

      <CodeInput v-if="needsCode" id="reset-code" v-model="code" />

      <AlertMessage v-if="submitError" variant="error">
        <p>{{ submitError }}</p>
        <RouterLink
          v-if="errorKind === 'link_expired'"
          :to="{ name: 'forgot-password' }"
          class="font-medium underline"
        >
          {{ $t('auth.reset.requestNew') }}
        </RouterLink>
      </AlertMessage>

      <Button type="submit" class="w-full font-semibold" :disabled="isSubmitting">
        {{ isSubmitting ? $t('common.loading') : $t('auth.reset.submit') }}
      </Button>
    </form>
  </AuthShell>
</template>
