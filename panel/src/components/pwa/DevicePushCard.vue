<script setup lang="ts">
import { notifyError, notifySuccess } from '@/lib/notify'

/** Hesabım: "Bu cihazda bildirim" anahtarı. Sunucu hazır değilse hiç çizilmez. */
const { t } = useI18n()
const { status, pending, enable, disable } = usePush()
const guideOpen = ref(false)

async function toggle(value: boolean): Promise<void> {
  try {
    if (!value) {
      await disable()
      notifySuccess(t('push.turnedOff'))
    } else if (await enable()) {
      notifySuccess(t('push.turnedOn'))
    }
  } catch {
    notifyError(t('push.failed'))
  }
}
</script>

<template>
  <Card v-if="status !== 'hidden'" class="gap-3 p-5">
    <h3 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
      {{ t('push.title') }}
    </h3>
    <div v-if="status === 'on' || status === 'off'" class="flex items-center justify-between gap-4">
      <Label for="device-push" class="min-h-11 flex-1">{{ t('push.label') }}</Label>
      <Switch
        id="device-push"
        class="touch-area"
        :model-value="status === 'on'"
        :disabled="pending"
        @update:model-value="toggle"
      />
    </div>
    <p class="text-muted-foreground text-sm">{{ t(`push.hint.${status}`) }}</p>
    <Button v-if="status === 'install'" variant="outline" class="h-11" @click="guideOpen = true">
      {{ t('install.title') }}
    </Button>
    <InstallGuideDialog :open="guideOpen" @close="guideOpen = false" />
  </Card>
</template>
