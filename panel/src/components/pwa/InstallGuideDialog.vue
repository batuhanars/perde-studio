<script setup lang="ts">
import { Copy, EllipsisVertical, Share, SquarePlus } from 'lucide-vue-next'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { PANEL_HOST } from '@/lib/appLinks'
import { notifyError, notifySuccess } from '@/lib/notify'

/** "Ana Ekrana Ekle" adımları: cihaza göre, tarayıcıdaki düğmelerin resmiyle. */
defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const { platform, isInAppBrowser, canPrompt, prompt } = useInstall()

const isApple = platform === 'iphone' || platform === 'ipad'

interface Step {
  text: string
  note?: string
  icon?: Component
  label?: string
}

const steps = computed<Step[]>(() => {
  if (isApple) {
    return [
      {
        text: t(platform === 'ipad' ? 'install.ipad.share' : 'install.iphone.share'),
        note: t('install.iphone.shareNote'),
        icon: Share,
        label: t('install.iphone.shareLabel'),
      },
      { text: t('install.iphone.pick'), icon: SquarePlus, label: t('install.iphone.pickLabel') },
      { text: t('install.iphone.add'), label: t('install.iphone.addLabel') },
      { text: t('install.iphone.open') },
    ]
  }
  return [
    { text: t('install.android.menu'), icon: EllipsisVertical },
    { text: t('install.android.pick'), icon: SquarePlus, label: t('install.android.pickLabel') },
    { text: t('install.android.open') },
  ]
})

async function copyAddress(): Promise<void> {
  try {
    await navigator.clipboard.writeText(`https://${PANEL_HOST}`)
    notifySuccess(t('install.copied'))
  } catch {
    notifyError(t('install.copyFailed', { host: PANEL_HOST }))
  }
}

async function install(): Promise<void> {
  await prompt()
  emit('close')
}
</script>

<template>
  <Dialog :open="open" @update:open="(value: boolean) => !value && emit('close')">
    <DialogContent class="max-h-[90dvh] overflow-y-auto sm:max-w-md">
      <div class="space-y-1.5 pr-8">
        <DialogTitle class="text-lg font-semibold">{{ t('install.title') }}</DialogTitle>
        <DialogDescription class="text-muted-foreground text-sm">{{
          t('install.description')
        }}</DialogDescription>
      </div>

      <div v-if="isInAppBrowser" class="space-y-3">
        <p>{{ t(isApple ? 'install.inApp.apple' : 'install.inApp.android') }}</p>
        <Button variant="outline" class="h-11 w-full" @click="copyAddress">
          <Copy aria-hidden="true" />
          {{ t('install.copy') }}
        </Button>
      </div>

      <Button v-else-if="canPrompt" class="h-12 w-full" @click="install">
        {{ t('install.now') }}
      </Button>

      <ol v-else class="space-y-4">
        <li v-for="(step, index) in steps" :key="step.text" class="flex gap-3">
          <span
            class="bg-primary text-primary-foreground flex size-7 shrink-0 items-center justify-center rounded-full text-sm font-bold"
            aria-hidden="true"
          >
            {{ index + 1 }}
          </span>
          <div class="min-w-0 flex-1 space-y-2">
            <p class="pt-0.5">{{ step.text }}</p>
            <!-- Cihazda görünen düğmenin benzeri; adımın metni zaten söylüyor. -->
            <span
              v-if="step.icon || step.label"
              class="bg-muted text-foreground inline-flex min-h-11 items-center gap-3 rounded-xl border px-4 font-medium"
              aria-hidden="true"
            >
              <component :is="step.icon" v-if="step.icon" class="text-primary size-5" />
              {{ step.label }}
            </span>
            <p v-if="step.note" class="text-muted-foreground text-sm">{{ step.note }}</p>
          </div>
        </li>
      </ol>
    </DialogContent>
  </Dialog>
</template>
