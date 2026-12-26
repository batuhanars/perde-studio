<script setup lang="ts">
import { Reply, SendHorizontal } from 'lucide-vue-next'
import { notifySuccess } from '@/lib/notify'
import { supportDraftKey } from '@/lib/supportDraft'
import { BODY_MAX } from '@/types/support'

/**
 * Yazışma kartının altındaki "Cevapla" düğmesi ve açılan yazı alanı. Taslak sekmede saklanır (hata, veri yenileme ve
 * sayfa yenilemede kaybolmaz); taslak varsa alan açık gelir.
 */
const props = defineProps<{
  /** Talep başına ayrı taslak; değişince bileşen `:key` ile yeniden kurulmalı. */
  draftKey: string
  recipient: string
  send: (body: string) => Promise<unknown>
  /** Verilirse "Gönder ve Kapat" da çıkar: cevap gittikten sonra çağrılır. */
  close?: () => Promise<unknown>
  errorPrefix: string
}>()

const auth = useAuthStore()
const { messageFor } = useErrorMessage()
const { t } = useI18n()
const draft = useSessionStorage(supportDraftKey(auth.user?.id, props.draftKey), '')
const open = ref(draft.value.trim() !== '')
const busy = ref(false)
const error = ref('')
const isEmpty = computed(() => draft.value.trim() === '')

const field = useTemplateRef<{ focus: () => void }>('field')
const opener = useTemplateRef<{ $el: HTMLButtonElement }>('opener')

async function show(): Promise<void> {
  open.value = true
  await nextTick()
  field.value?.focus()
}

/** Vazgeçmek taslağı silmez, yalnız alanı kapatır. */
async function hide(): Promise<void> {
  open.value = false
  error.value = ''
  await nextTick()
  opener.value?.$el.focus()
}

async function submit(thenClose = false): Promise<void> {
  if (isEmpty.value || busy.value) return
  busy.value = true
  error.value = ''
  let sent = false
  try {
    await props.send(draft.value.trim())
    // Cevap gitti: kapatma hata verse de aynı metin ikinci kez gönderilmesin.
    sent = true
    draft.value = ''
    if (thenClose) await props.close?.()
    notifySuccess(t(thenClose ? 'feedback.replySentAndClosed' : 'feedback.replySent'))
    await hide()
  } catch (err) {
    error.value = sent ? t('support.sentNotClosed') : messageFor(err, props.errorPrefix)
  } finally {
    busy.value = false
  }
}

/** Ctrl + Enter (Mac'te Cmd + Enter) gönderir; düz Enter satır açar. */
function onEnter(event: KeyboardEvent): void {
  if (!event.ctrlKey && !event.metaKey) return
  event.preventDefault()
  void submit()
}
</script>

<template>
  <div class="border-t p-4 sm:px-5">
    <Button v-if="!open" ref="opener" variant="outline" @click="show">
      <Reply class="size-4" aria-hidden="true" />
      {{ $t('support.answer') }}
    </Button>
    <form v-else class="space-y-3" @submit.prevent="submit()">
      <Label :for="`reply-${draftKey}`" class="text-muted-foreground text-xs font-normal">
        {{ $t('support.to', { name: recipient }) }}
      </Label>
      <TextArea
        :id="`reply-${draftKey}`"
        ref="field"
        v-model="draft"
        rows="6"
        :maxlength="BODY_MAX"
        :readonly="busy"
        :placeholder="$t('support.reply')"
        @keydown.enter="onEnter"
      />
      <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
      <div class="flex flex-wrap items-center gap-2">
        <Button type="submit" :disabled="busy || isEmpty">
          <SendHorizontal class="size-4" aria-hidden="true" />
          {{ $t(busy ? 'support.sending' : 'support.send') }}
        </Button>
        <Button
          v-if="close"
          type="button"
          variant="outline"
          :disabled="busy || isEmpty"
          @click="submit(true)"
        >
          {{ $t('support.sendAndClose') }}
        </Button>
        <Button type="button" variant="ghost" :disabled="busy" @click="hide">
          {{ $t('support.discard') }}
        </Button>
        <span class="text-muted-foreground ml-auto hidden text-xs sm:inline">
          {{ $t('support.shortcut') }}
        </span>
      </div>
    </form>
  </div>
</template>
