<script setup lang="ts">
import { BellRing, Smartphone, X } from 'lucide-vue-next'
import { notifyError, notifySuccess } from '@/lib/notify'

/** Bugün ekranı: önce "Ana Ekrana Ekle", eklenince "Bildirimleri Aç". Kapatılan kart bu cihazda bir daha çıkmaz. */
const { t } = useI18n()
const { canInstall } = useInstall()
const { status, pending, enable } = usePush()

const dismissed = useLocalStorage<string[]>('phone-setup-dismissed', [])
const guideOpen = ref(false)

const card = computed<'install' | 'push' | null>(() => {
  if (canInstall.value && !dismissed.value.includes('install')) return 'install'
  if (status.value === 'off' && !dismissed.value.includes('push')) return 'push'
  return null
})

function dismiss(): void {
  if (card.value) dismissed.value = [...dismissed.value, card.value]
}

async function act(): Promise<void> {
  if (card.value === 'install') {
    guideOpen.value = true
    return
  }
  try {
    if (await enable()) notifySuccess(t('push.turnedOn'))
  } catch {
    notifyError(t('push.failed'))
  }
}
</script>

<template>
  <section v-if="card" class="bg-card relative flex gap-3 rounded-xl border p-4 pr-12">
    <component
      :is="card === 'install' ? Smartphone : BellRing"
      class="text-primary mt-0.5 size-6 shrink-0"
      aria-hidden="true"
    />
    <div class="min-w-0 flex-1 space-y-3">
      <div>
        <h2 class="font-semibold">{{ t(`phoneSetup.${card}.title`) }}</h2>
        <p class="text-muted-foreground text-sm">{{ t(`phoneSetup.${card}.text`) }}</p>
      </div>
      <Button class="h-11" :disabled="pending" @click="act">
        {{ t(`phoneSetup.${card}.action`) }}
      </Button>
    </div>
    <button
      type="button"
      class="text-muted-foreground focus-visible:ring-ring absolute top-0 right-0 flex size-11 items-center justify-center rounded-xl outline-none focus-visible:ring-3"
      :aria-label="t('phoneSetup.dismiss')"
      @click="dismiss"
    >
      <X class="size-5" aria-hidden="true" />
    </button>
  </section>
  <InstallGuideDialog :open="guideOpen" @close="guideOpen = false" />
</template>
