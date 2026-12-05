<script setup lang="ts">
import { loadTurnstile, TURNSTILE_SITE_KEY, turnstileEnabled } from '@/lib/turnstile'

/** Jeton beklemesinin üst sınırı: aşılırsa form jetonsuz gönderilir. */
const TOKEN_WAIT_MS = 4000

const container = ref<HTMLElement | null>(null)
let widgetId: string | null = null
let api: Awaited<ReturnType<typeof loadTurnstile>> = null
let token: string | null = null
let failed = false
let waiters: Array<(value: string | undefined) => void> = []

function settle(value: string | undefined): void {
  const pending = waiters
  waiters = []
  pending.forEach((resolve) => resolve(value))
}

/** Jeton tek kullanımlıktır: verildikten sonra widget yenilenir. Anahtar yoksa `undefined`. */
async function getToken(): Promise<string | undefined> {
  if (!turnstileEnabled || failed) return undefined
  if (token === null) {
    await new Promise<void>((resolve) => {
      const timer = setTimeout(() => {
        waiters = waiters.filter((w) => w !== done)
        resolve()
      }, TOKEN_WAIT_MS)
      const done = () => {
        clearTimeout(timer)
        resolve()
      }
      waiters.push(done)
    })
  }
  const value = token ?? undefined
  token = null
  if (value && api && widgetId !== null) api.reset(widgetId)
  return value
}

onMounted(async () => {
  if (!turnstileEnabled || !container.value) return
  api = await loadTurnstile()
  if (!api || !container.value) {
    failed = true
    return
  }
  widgetId = api.render(container.value, {
    sitekey: TURNSTILE_SITE_KEY,
    appearance: 'interaction-only',
    callback: (value) => {
      token = value
      settle(value)
    },
    'error-callback': () => {
      token = null
      failed = true
      settle(undefined)
    },
    'expired-callback': () => {
      token = null
    },
    'timeout-callback': () => {
      token = null
    },
  })
})

onBeforeUnmount(() => {
  if (api && widgetId !== null) api.remove(widgetId)
})

defineExpose({ getToken })
</script>

<template>
  <div v-if="turnstileEnabled" ref="container" class="flex justify-center"></div>
</template>
