<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { Reply } from 'lucide-vue-next'
import { BODY_MAX } from '@/types/support'

/**
 * "Cevapla" düğmesi ve açılan yazı alanı. Taslak sekmede saklanır (hata, veri yenileme ve sayfa yenilemede kaybolmaz);
 * taslak varsa alan açık gelir.
 */
const props = defineProps<{
  /** Talep başına ayrı taslak; değişince bileşen `:key` ile yeniden kurulmalı. */
  draftKey: string
  recipient: string
  subject: string
  send: (body: string) => Promise<unknown>
  errorPrefix: string
}>()

const auth = useAuthStore()
const { messageFor } = useErrorMessage()
const { t } = useI18n()
const draft = useSessionStorage(`panel-support-draft:${auth.user?.id}:${props.draftKey}`, '')
const open = ref(draft.value.trim() !== '')
const busy = ref(false)
const error = ref('')

const field = useTemplateRef<{ $el: HTMLTextAreaElement }>('field')
const opener = useTemplateRef<{ $el: HTMLButtonElement }>('opener')

async function show(): Promise<void> {
  open.value = true
  await nextTick()
  field.value?.$el.focus()
}

/** Vazgeçmek taslağı silmez, yalnız alanı kapatır. */
async function hide(): Promise<void> {
  open.value = false
  error.value = ''
  await nextTick()
  opener.value?.$el.focus()
}

async function submit(): Promise<void> {
  const body = draft.value.trim()
  if (body === '' || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await props.send(body)
    notifySuccess(t('feedback.replySent'))
    draft.value = ''
    await hide()
  } catch (err) {
    error.value = messageFor(err, props.errorPrefix)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Button v-if="!open" ref="opener" variant="outline" @click="show">
    <Reply class="size-4" aria-hidden="true" />
    {{ $t('support.answer') }}
  </Button>
  <Card v-else class="p-4">
    <form class="space-y-3" @submit.prevent="submit">
      <dl class="text-sm">
        <div class="border-b py-1.5 break-words">
          <dt class="sr-only">{{ $t('support.recipient') }}</dt>
          <dd>{{ $t('support.to', { name: recipient }) }}</dd>
        </div>
        <div class="border-b py-1.5 wrap-anywhere">
          <dt class="sr-only">{{ $t('support.form.subject') }}</dt>
          <dd>{{ $t('support.replySubject', { subject }) }}</dd>
        </div>
      </dl>
      <Label :for="`reply-${draftKey}`" class="sr-only">{{ $t('support.reply') }}</Label>
      <TextArea
        :id="`reply-${draftKey}`"
        ref="field"
        v-model="draft"
        rows="6"
        :maxlength="BODY_MAX"
        :placeholder="$t('support.reply')"
      />
      <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
      <div class="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" :disabled="busy" @click="hide">
          {{ $t('support.discard') }}
        </Button>
        <Button type="submit" :disabled="busy || draft.trim() === ''">
          {{ $t(busy ? 'support.sending' : 'support.send') }}
        </Button>
      </div>
    </form>
  </Card>
</template>
