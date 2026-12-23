<script setup lang="ts">
import { useSupportActions } from '@/composables/useSupport'
import {
  BODY_MAX,
  FIRST_BODY_MIN,
  SUBJECT_MAX,
  SUBJECT_MIN,
  SUPPORT_CATEGORIES,
  type SupportCategory,
} from '@/types/support'

const router = useRouter()
const auth = useAuthStore()
const { t } = useI18n()
const { messageFor } = useErrorMessage()
const { create } = useSupportActions()

// Taslak sekmede saklanır: hata ve sayfa yenilemede kaybolmaz.
const draft = useSessionStorage(`panel-support-draft:${auth.user?.id}:new`, {
  category: '' as SupportCategory | '',
  subject: '',
  body: '',
})
const error = ref('')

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
  if (error.value !== '' || category === '') return
  try {
    const id = await create.mutateAsync({ category, subject, body })
    draft.value = { category: '', subject: '', body: '' }
    await router.replace({ name: 'support-thread', params: { id } })
  } catch (err) {
    error.value = messageFor(err, 'support.errors')
  }
}
</script>

<template>
  <div class="max-w-2xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('support.new') }}</h1>
    <Card class="p-4 sm:p-6">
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
          <Input id="support-subject" v-model="draft.subject" :maxlength="SUBJECT_MAX" />
        </div>
        <div class="space-y-1.5">
          <Label for="support-body">{{ $t('support.form.body') }}</Label>
          <TextArea id="support-body" v-model="draft.body" rows="7" :maxlength="BODY_MAX" />
        </div>
        <AlertMessage v-if="error" variant="error">{{ error }}</AlertMessage>
        <div class="flex flex-wrap justify-end gap-2">
          <Button variant="outline" as-child>
            <RouterLink :to="{ name: 'support' }">{{ $t('common.cancel') }}</RouterLink>
          </Button>
          <Button type="submit" :disabled="create.isPending.value">
            {{ $t(create.isPending.value ? 'support.sending' : 'support.send') }}
          </Button>
        </div>
      </form>
    </Card>
  </div>
</template>
