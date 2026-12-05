<script setup lang="ts">
import { api } from '@/lib/api'
import { classifyError } from '@/lib/errors'

const RESEND_WAIT_SECONDS = 60

const props = defineProps<{ email: string }>()

const { t, te } = useI18n()

const turnstile = ref<{ getToken: () => Promise<string | undefined> } | null>(null)
const remaining = ref(RESEND_WAIT_SECONDS)
const sending = ref(false)
const resent = ref(false)
const error = ref<string | null>(null)

const { pause, resume } = useIntervalFn(
  () => {
    remaining.value -= 1
    if (remaining.value <= 0) pause()
  },
  1000,
  { immediate: true },
)

async function resend(): Promise<void> {
  sending.value = true
  error.value = null
  resent.value = false
  try {
    await api.auth.resendSignupEmail(props.email, await turnstile.value?.getToken())
    resent.value = true
  } catch (err) {
    const key = `signup.errors.${classifyError(err)}`
    error.value = t(te(key) ? key : 'signup.errors.unknown')
  } finally {
    sending.value = false
    // Başarıda da hatada da yeniden sayaç: art arda istek hız sınırına takılmasın.
    remaining.value = RESEND_WAIT_SECONDS
    resume()
  }
}
</script>

<template>
  <div class="space-y-4">
    <AlertMessage variant="info">
      {{ $t('signup.sent.body', { email }) }}
    </AlertMessage>

    <AlertMessage v-if="resent" variant="success">{{ $t('signup.sent.resent') }}</AlertMessage>
    <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>

    <TurnstileWidget ref="turnstile" />

    <Button
      type="button"
      variant="outline"
      class="w-full"
      :disabled="sending || remaining > 0"
      @click="resend"
    >
      {{
        remaining > 0
          ? $t('signup.sent.resendWait', { seconds: remaining })
          : $t('signup.sent.resend')
      }}
    </Button>
  </div>
</template>
