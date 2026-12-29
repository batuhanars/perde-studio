<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import {
  BODY_MAX,
  FIRST_BODY_MIN,
  SUBJECT_MAX,
  SUBJECT_MIN,
  SUPPORT_CATEGORIES,
  type SupportCategory,
} from '@/types/support'
import { useSupportActions } from '@/composables/useSupport'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'

const open = defineModel<boolean>('open', { required: true })

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { create } = useSupportActions()

// Taslak sekmede saklanır: hata, kapatma ve sayfa yenilemede kaybolmaz.
const draft = useSessionStorage(`panel-support-draft:${auth.user?.id}:new`, {
  category: '' as SupportCategory | '',
  subject: '',
  body: '',
})
const error = ref('')
const dirty = computed(() => Object.values(draft.value).some((v) => v.trim() !== ''))

watch(open, () => (error.value = ''))

const PAYMENT_PLANS = ['monthly', 'yearly'] as const

function paymentRequest(code: (typeof PAYMENT_PLANS)[number]) {
  const plan = t(`support.paymentRequest.${code}`)
  return {
    category: 'billing' as const,
    subject: t('support.paymentRequest.subject', { plan }),
    body: t('support.paymentRequest.body', { plan }),
  }
}

// Paketler'den gelince (`?new=1&plan=monthly`) talep hazır dolar; elle yazılmış taslak ezilmez.
watch(
  () => [open.value, route.query.plan] as const,
  ([isOpen, queryPlan]) => {
    const code = PAYMENT_PLANS.find((p) => p === queryPlan)
    if (!isOpen || !code) return
    const untouched = PAYMENT_PLANS.some((p) => paymentRequest(p).body === draft.value.body)
    if (!dirty.value || untouched) draft.value = paymentRequest(code)
  },
  { immediate: true },
)

/** Dolu formda dışarı tıklamak pencereyi kapatmaz. */
function onInteractOutside(event: Event): void {
  if (dirty.value) event.preventDefault()
}

async function submit(): Promise<void> {
  const { category } = draft.value
  const subject = draft.value.subject.trim()
  const body = draft.value.body.trim()
  error.value = ''
  if (category === '') {
    error.value = t('support.form.categoryRequired')
  } else if (subject.length < SUBJECT_MIN) {
    error.value = t('support.form.subjectShort', { min: SUBJECT_MIN })
  } else if (body.length < FIRST_BODY_MIN) {
    error.value = t('support.form.bodyShort', { min: FIRST_BODY_MIN })
  }
  if (error.value !== '' || category === '' || create.isPending.value) return
  try {
    const id = await create.mutateAsync({ category, subject, body })
    notifySuccess(t('feedback.supportSent'))
    draft.value = { category: '', subject: '', body: '' }
    await router.replace({ name: 'support-thread', params: { id } })
  } catch (err) {
    error.value = messageFor(err, 'support.errors')
  }
}
</script>

<template>
  <Dialog v-model:open="open">
    <DialogContent @interact-outside="onInteractOutside">
      <DialogTitle class="text-foreground pr-8 text-lg font-semibold">
        {{ $t('support.new') }}
      </DialogTitle>
      <DialogDescription class="sr-only">{{ $t('support.newDescription') }}</DialogDescription>
      <form class="space-y-4" novalidate @submit.prevent="submit">
        <div class="space-y-1.5">
          <Label for="support-category">{{ $t('support.form.category') }}</Label>
          <Select v-model="draft.category">
            <SelectTrigger id="support-category" class="w-full">
              <SelectValue :placeholder="$t('support.form.categoryPlaceholder')" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem v-for="c in SUPPORT_CATEGORIES" :key="c" :value="c">
                {{ $t(`support.category.${c}`) }}
              </SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div class="space-y-1.5">
          <Label for="support-subject">{{ $t('support.form.subject') }}</Label>
          <Input
            id="support-subject"
            :placeholder="$t('examples.subject')"
            v-model="draft.subject"
            :maxlength="SUBJECT_MAX"
          />
        </div>
        <div class="space-y-1.5">
          <Label for="support-body">{{ $t('support.form.body') }}</Label>
          <TextArea
            id="support-body"
            :placeholder="$t('examples.supportBody')"
            v-model="draft.body"
            rows="6"
            :maxlength="BODY_MAX"
          />
        </div>
        <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
        <div class="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" @click="open = false">
            {{ $t('common.cancel') }}
          </Button>
          <Button type="submit" :disabled="create.isPending.value">
            {{ $t(create.isPending.value ? 'support.sending' : 'support.send') }}
          </Button>
        </div>
      </form>
    </DialogContent>
  </Dialog>
</template>
