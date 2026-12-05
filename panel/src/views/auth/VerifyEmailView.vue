<script setup lang="ts">
import { api } from '@/lib/api'
import { classifyError, type ApiErrorKind } from '@/lib/errors'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { t, te } = useI18n()

// Sayfa açılışında hiçbir istek atılmaz (e-posta önizleyicileri bağlantıyı açabilir);
// jeton yalnız düğmeye basılınca harcanır.
const tokenHash = computed(() =>
  typeof route.query.token_hash === 'string' ? route.query.token_hash : '',
)
const isValidLink = computed(() => tokenHash.value !== '' && route.query.type === 'signup')

type Phase = 'idle' | 'verifying' | 'completeFailed' | 'noCompany'
const phase = ref<Phase>('idle')
const errorKind = ref<ApiErrorKind | null>(null)

const errorText = computed(() => {
  if (!errorKind.value) return null
  const key = `verify.errors.${errorKind.value}`
  return t(te(key) ? key : 'verify.errors.unknown')
})

/** Oturum açıldı: firma kuruldu mu bakılır. Kurulamadıysa doğrulama tekrarlanmaz, yalnız tamamlama denenir. */
async function finish(): Promise<void> {
  phase.value = 'verifying'
  await auth.adoptSession()
  if (auth.statusState === 'error') {
    phase.value = 'completeFailed'
  } else if (!auth.status) {
    phase.value = 'noCompany'
  } else {
    await router.push({ name: 'packages', query: { welcome: '1' } })
  }
}

async function verify(): Promise<void> {
  errorKind.value = null
  phase.value = 'verifying'
  try {
    await api.auth.verifySignup(tokenHash.value)
  } catch (err) {
    errorKind.value = classifyError(err)
    phase.value = 'idle'
    return
  }
  await finish()
}
</script>

<template>
  <AuthShell
    :title="$t('verify.title')"
    :subtitle="isValidLink && phase === 'idle' ? $t('verify.subtitle') : undefined"
  >
    <div v-if="!isValidLink" class="space-y-4 text-center">
      <AlertMessage variant="error" class="text-left">{{ $t('verify.invalid') }}</AlertMessage>
      <RouterLink :to="{ name: 'login' }" class="text-primary text-sm hover:underline">
        {{ $t('auth.backToLogin') }}
      </RouterLink>
    </div>

    <div v-else-if="phase === 'completeFailed'" class="space-y-4">
      <AlertMessage variant="warning">{{ $t('verify.completeFailed') }}</AlertMessage>
      <Button class="w-full font-semibold" @click="finish">{{ $t('common.retry') }}</Button>
    </div>

    <div v-else-if="phase === 'noCompany'" class="space-y-4 text-center">
      <AlertMessage variant="error" class="text-left">{{ $t('verify.noCompany') }}</AlertMessage>
    </div>

    <div v-else class="space-y-4">
      <AlertMessage v-if="errorText" variant="error">
        <p>{{ errorText }}</p>
        <RouterLink
          v-if="errorKind === 'link_expired'"
          :to="{ name: 'login' }"
          class="font-medium underline"
        >
          {{ $t('auth.backToLogin') }}
        </RouterLink>
      </AlertMessage>

      <Button class="w-full font-semibold" :disabled="phase === 'verifying'" @click="verify">
        {{ phase === 'verifying' ? $t('common.loading') : $t('verify.submit') }}
      </Button>
    </div>
  </AuthShell>
</template>
