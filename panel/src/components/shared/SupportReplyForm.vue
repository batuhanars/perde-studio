<script setup lang="ts">
import { BODY_MAX } from '@/types/support'

/** Cevap kutusu. Taslak sekmede saklanır: hata, veri yenileme ve sayfa yenilemede kaybolmaz. */
const props = defineProps<{
  /** Talep başına ayrı taslak; değişince bileşen `:key` ile yeniden kurulmalı. */
  draftKey: string
  send: (body: string) => Promise<unknown>
  errorPrefix: string
}>()

const auth = useAuthStore()
const { messageFor } = useErrorMessage()
const draft = useSessionStorage(`panel-support-draft:${auth.user?.id}:${props.draftKey}`, '')
const busy = ref(false)
const error = ref('')

async function submit(): Promise<void> {
  const body = draft.value.trim()
  if (body === '' || busy.value) return
  busy.value = true
  error.value = ''
  try {
    await props.send(body)
    draft.value = ''
  } catch (err) {
    error.value = messageFor(err, props.errorPrefix)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <form class="space-y-2" @submit.prevent="submit">
    <Label :for="`reply-${draftKey}`">{{ $t('support.reply') }}</Label>
    <TextArea :id="`reply-${draftKey}`" v-model="draft" rows="4" :maxlength="BODY_MAX" />
    <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
    <div class="flex justify-end">
      <Button type="submit" :disabled="busy || draft.trim() === ''">
        {{ $t(busy ? 'support.sending' : 'support.send') }}
      </Button>
    </div>
  </form>
</template>
