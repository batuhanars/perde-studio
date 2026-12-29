<script setup lang="ts">
import { useQuery } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import {
  ANNOUNCEMENT_MAX,
  ANNOUNCEMENT_MIN,
  TITLE_MAX,
  TITLE_MIN,
  type AnnouncementAudience,
} from '@/types/support'
import { useAnnouncements } from '@/composables/useSupport'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { createSendIds, recipientsFor, type AnnouncementDraft } from '@/lib/announcement'
import { api } from '@/lib/api'
import { classifyError } from '@/lib/errors'
import NameList from './NameList.vue'
import RecipientPicker from './RecipientPicker.vue'

type Audience = Exclude<AnnouncementAudience, 'test'>

/**
 * Yeni duyuru: önce form, sonra aynı pencerede alıcı onayı. `preset` her açılışta uygulanır (Tekrar Kullan,
 * firma sayfası); verilmezse yarım kalan taslak durur.
 */
const props = defineProps<{
  preset?: {
    title?: string
    body?: string
    audience: Audience | null
    companyIds: string[]
  } | null
}>()
const open = defineModel<boolean>('open', { required: true })

const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { announce } = useAnnouncements()
const sendIds = createSendIds()

const title = ref('')
const body = ref('')
/** `null`: henüz seçilmedi, ilerlenmez. */
const audience = ref<Audience | null>('all')
const selected = ref<string[]>([])
const step = ref<'form' | 'confirm'>('form')
const error = ref('')
const busy = ref(false)

const titleField = useTemplateRef<{ $el: HTMLInputElement }>('titleField')
const backButton = useTemplateRef<{ $el: HTMLButtonElement }>('backButton')

const companies = useQuery({
  queryKey: ['admin', 'companies', ''],
  queryFn: () => api.admin.companies(''),
  enabled: open,
  refetchOnMount: 'always',
})
const list = computed(() => companies.data.value ?? null)
const listFailed = computed(() => companies.isError.value && !list.value)
const listed = computed(() => audience.value === 'only' || audience.value === 'except')

const recipients = computed(() =>
  list.value && audience.value ? recipientsFor(audience.value, selected.value, list.value) : [],
)
const excluded = computed(() =>
  (list.value ?? []).filter((c) => selected.value.includes(c.id)).map((c) => c.name),
)
const testCompanies = computed(() => (list.value ? recipientsFor('test', [], list.value) : []))
const summary = computed(() => {
  const count = recipients.value.length
  if (!list.value) return t('announcements.summary.allUnknown')
  if (listed.value && !selected.value.length) return t('announcements.errors.emptySelection')
  if (audience.value !== 'except') return t('announcements.summary.count', { count })
  return excluded.value.length <= 2
    ? t('announcements.summary.except', { names: excluded.value.join(', '), count })
    : t('announcements.summary.exceptMany', { excluded: excluded.value.length, count })
})
const canSend = computed(() => {
  if (!list.value) return audience.value === 'all'
  return recipients.value.length > 0 && (!listed.value || selected.value.length > 0)
})

// Silinmiş firmalar seçimde kalmaz.
watch(list, (rows) => {
  if (!rows) return
  const known = new Set(rows.map((c) => c.id))
  if (selected.value.some((id) => !known.has(id))) {
    selected.value = selected.value.filter((id) => known.has(id))
  }
})

watch(
  open,
  (value) => {
    error.value = ''
    step.value = 'form'
    if (!value || !props.preset) return
    title.value = props.preset.title ?? title.value
    body.value = props.preset.body ?? body.value
    audience.value = props.preset.audience
    selected.value = [...props.preset.companyIds]
  },
  { immediate: true },
)

/** Gönderirken pencere kapanmaz: sonuç kaybolmasın. */
function onOpenChange(value: boolean): void {
  if (!value && busy.value) return
  open.value = value
}

/** Dolu formda dışarı tıklamak pencereyi kapatmaz. */
function onInteractOutside(event: Event): void {
  if (busy.value || title.value.trim() !== '' || body.value.trim() !== '') event.preventDefault()
}

function formError(): string {
  if (!audience.value) return t('announcements.errors.chooseAudience')
  if (listed.value) {
    if (!list.value) return t('announcements.errors.listNotReady')
    if (!selected.value.length) return t('announcements.errors.emptySelection')
    if (audience.value === 'only' && recipients.value.length < selected.value.length) {
      return t('announcements.errors.company_without_owner')
    }
  }
  if (list.value && !recipients.value.length) return t('announcements.errors.noneLeft')
  if (title.value.trim().length < TITLE_MIN) {
    return t('announcements.titleShort', { min: TITLE_MIN })
  }
  if (body.value.trim().length < ANNOUNCEMENT_MIN) {
    return t('announcements.bodyShort', { min: ANNOUNCEMENT_MIN })
  }
  return ''
}

async function review(): Promise<void> {
  error.value = formError()
  if (error.value !== '') return
  step.value = 'confirm'
  await nextTick()
  backButton.value?.$el.focus()
}

async function back(): Promise<void> {
  error.value = ''
  step.value = 'form'
  await nextTick()
  titleField.value?.$el.focus()
}

async function send(target: AnnouncementAudience): Promise<void> {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const draft: AnnouncementDraft = {
    title: title.value.trim(),
    body: body.value.trim(),
    audience: target,
    companyIds: target === 'only' || target === 'except' ? [...selected.value] : [],
  }
  try {
    const result = await announce.mutateAsync({ id: sendIds.idFor(draft), ...draft })
    sendIds.answered(draft)
    if (result.audience !== target) {
      error.value = t('announcements.errors.mismatch')
    } else if (target === 'test') {
      // Deneme: pencere ve metin yerinde kalır.
      toast.success(t('announcements.testSent', { count: result.sent }))
    } else {
      title.value = ''
      body.value = ''
      audience.value = 'all'
      selected.value = []
      open.value = false
      toast.success(t('announcements.sent', { count: result.sent }))
    }
  } catch (err) {
    const kind = classifyError(err)
    // Cevap gelmediyse aynı kimlikle yeniden denenir.
    if (kind !== 'network' && kind !== 'unknown') sendIds.answered(draft)
    error.value = messageFor(err, 'announcements.errors')
    if (kind === 'not_found') void companies.refetch()
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Dialog :open="open" @update:open="onOpenChange">
    <DialogContent @interact-outside="onInteractOutside">
      <DialogTitle class="text-foreground pr-8 text-lg font-semibold">
        {{ $t(step === 'form' ? 'announcements.new' : 'announcements.confirmTitle') }}
      </DialogTitle>

      <form v-if="step === 'form'" class="min-w-0 space-y-4" novalidate @submit.prevent="review">
        <DialogDescription class="sr-only">
          {{ $t('announcements.formDescription') }}
        </DialogDescription>

        <fieldset class="min-w-0 space-y-2">
          <legend class="text-foreground mb-1.5 text-sm font-medium">
            {{ $t('announcements.audience.legend') }}
          </legend>
          <div class="flex flex-col gap-1 sm:flex-row sm:flex-wrap sm:gap-x-4">
            <label
              v-for="value in ['all', 'only', 'except'] as const"
              :key="value"
              class="flex min-h-9 cursor-pointer items-center gap-2 text-sm"
            >
              <input
                v-model="audience"
                type="radio"
                name="announcement-audience"
                class="accent-primary size-4"
                :value="value"
              />
              {{ $t(`announcements.audience.${value}`) }}
            </label>
          </div>
          <p v-if="audience" class="text-muted-foreground text-xs">
            {{ $t(`announcements.audience.${audience}Hint`) }}
          </p>
          <AlertMessage v-if="listFailed" variant="error">
            {{ $t('announcements.picker.loadError') }}
            <button type="button" class="font-medium underline" @click="companies.refetch()">
              {{ $t('announcements.picker.retry') }}
            </button>
          </AlertMessage>
          <LoadingSkeleton v-else-if="listed && !list" variant="rows" />
          <RecipientPicker
            v-else-if="(audience === 'only' || audience === 'except') && list"
            v-model="selected"
            :companies="list"
            :mode="audience"
          />
        </fieldset>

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
          <Button type="submit">{{ $t('announcements.next') }}</Button>
        </div>
      </form>

      <template v-else>
        <DialogDescription class="text-foreground text-sm font-medium wrap-anywhere">
          {{ summary }}
        </DialogDescription>
        <NameList
          :label="$t('announcements.summary.recipients')"
          :names="recipients.map((c) => c.name)"
        />
        <NameList
          v-if="audience === 'except'"
          :label="$t('announcements.summary.excluded')"
          :names="excluded"
        />
        <div class="min-w-0 space-y-1 rounded-lg border p-3 text-sm">
          <p class="font-semibold wrap-anywhere">{{ title.trim() }}</p>
          <p class="wrap-anywhere whitespace-pre-wrap">{{ body.trim() }}</p>
        </div>
        <p class="text-muted-foreground text-xs">{{ $t('announcements.note') }}</p>
        <div class="space-y-1">
          <Button
            variant="outline"
            class="w-full"
            :disabled="busy || !testCompanies.length"
            @click="send('test')"
          >
            {{ $t('announcements.sendTest') }}
          </Button>
          <p v-if="!testCompanies.length" class="text-muted-foreground text-xs">
            {{ $t(list ? 'announcements.noTestCompany' : 'announcements.picker.loadError') }}
          </p>
        </div>
        <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
        <div class="flex flex-wrap justify-end gap-2">
          <Button ref="backButton" variant="outline" :disabled="busy" @click="back">
            {{ $t('announcements.back') }}
          </Button>
          <Button :disabled="busy || !canSend" @click="audience && send(audience)">
            {{ $t('announcements.confirm') }}
          </Button>
        </div>
      </template>
    </DialogContent>
  </Dialog>
</template>
