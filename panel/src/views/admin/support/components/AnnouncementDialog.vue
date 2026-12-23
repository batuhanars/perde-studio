<script setup lang="ts">
import { toast } from 'vue-sonner'
import { ANNOUNCEMENT_MAX, ANNOUNCEMENT_MIN, TITLE_MAX, TITLE_MIN } from '@/types/support'
import { useAnnouncements } from '@/composables/useSupport'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { api } from '@/lib/api'

/** Yeni duyuru: önce form, sonra aynı pencerede "N firmaya gider" onayı. */
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { announce } = useAnnouncements()

const title = ref('')
const body = ref('')
const error = ref('')
const busy = ref(false)
/** Onay adımındaki firma sayısı; `null` ise form adımı. */
const count = ref<number | null>(null)

const titleField = useTemplateRef<{ $el: HTMLInputElement }>('titleField')
const backButton = useTemplateRef<{ $el: HTMLButtonElement }>('backButton')

// Kapanınca yazılanlar kalır, pencere form adımından açılır.
watch(open, () => {
  error.value = ''
  count.value = null
})

/** Dolu formda ya da gönderirken dışarı tıklamak pencereyi kapatmaz. */
function onInteractOutside(event: Event): void {
  if (busy.value || title.value.trim() !== '' || body.value.trim() !== '') event.preventDefault()
}

async function review(): Promise<void> {
  error.value = ''
  if (title.value.trim().length < TITLE_MIN) {
    error.value = t('announcements.titleShort', { min: TITLE_MIN })
  } else if (body.value.trim().length < ANNOUNCEMENT_MIN) {
    error.value = t('announcements.bodyShort', { min: ANNOUNCEMENT_MIN })
  }
  if (error.value !== '' || busy.value) return
  busy.value = true
  try {
    // Onaydaki sayı firma listesinden; kesin sayıyı gönderim yanıtı verir.
    count.value = (await api.admin.companies('')).length
  } catch (err) {
    error.value = messageFor(err, 'admin.errors')
  } finally {
    busy.value = false
  }
  // Gönderirken devre dışı düğme odak alamaz: meşguliyet bittikten sonra.
  await nextTick()
  backButton.value?.$el.focus()
}

async function back(): Promise<void> {
  error.value = ''
  count.value = null
  await nextTick()
  titleField.value?.$el.focus()
}

async function send(): Promise<void> {
  if (busy.value) return
  busy.value = true
  error.value = ''
  try {
    const sent = await announce.mutateAsync({
      title: title.value.trim(),
      body: body.value.trim(),
    })
    title.value = ''
    body.value = ''
    open.value = false
    toast.success(t('announcements.sent', { count: sent }))
  } catch (err) {
    error.value = messageFor(err, 'admin.errors')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent @interact-outside="onInteractOutside">
      <DialogTitle class="text-foreground pr-8 text-lg font-semibold">
        {{ $t(count === null ? 'announcements.new' : 'announcements.confirmTitle') }}
      </DialogTitle>

      <form v-if="count === null" class="space-y-4" novalidate @submit.prevent="review">
        <DialogDescription class="sr-only">
          {{ $t('announcements.formDescription') }}
        </DialogDescription>
        <div class="space-y-1.5">
          <Label for="announcement-title">{{ $t('announcements.heading') }}</Label>
          <Input id="announcement-title" ref="titleField" v-model="title" :maxlength="TITLE_MAX" />
        </div>
        <div class="space-y-1.5">
          <Label for="announcement-body">{{ $t('announcements.body') }}</Label>
          <TextArea id="announcement-body" v-model="body" rows="5" :maxlength="ANNOUNCEMENT_MAX" />
          <p class="text-muted-foreground text-xs">{{ $t('announcements.note') }}</p>
        </div>
        <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
        <div class="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" @click="open = false">
            {{ $t('common.cancel') }}
          </Button>
          <Button type="submit" :disabled="busy">{{ $t('announcements.next') }}</Button>
        </div>
      </form>

      <template v-else>
        <DialogDescription class="text-foreground text-sm font-medium">
          {{ $t('announcements.confirmDescription', { count }) }}
        </DialogDescription>
        <div class="space-y-1 rounded-lg border p-3 text-sm">
          <p class="font-semibold wrap-anywhere">{{ title.trim() }}</p>
          <p class="wrap-anywhere whitespace-pre-wrap">{{ body.trim() }}</p>
        </div>
        <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
        <div class="flex flex-wrap justify-end gap-2">
          <Button ref="backButton" variant="outline" :disabled="busy" @click="back">
            {{ $t('announcements.back') }}
          </Button>
          <Button :disabled="busy" @click="send">{{ $t('announcements.confirm') }}</Button>
        </div>
      </template>
    </DialogContent>
  </Dialog>
</template>
