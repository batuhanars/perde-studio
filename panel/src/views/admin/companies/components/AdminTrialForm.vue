<script setup lang="ts">
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import type { AdminCompanyDetail } from '@/types/api'
import { api } from '@/lib/api'
import { extendedEndsOn } from '@/lib/dates'
import { formatDate } from '@/lib/format'

const MIN_DAYS = 1
const MAX_DAYS = 365
const DIGITS_ONLY = /^\d+$/

const props = defineProps<{ company: AdminCompanyDetail }>()

const { t } = useI18n()
const { confirm } = useConfirm()
const { messageFor } = useErrorMessage()
const queryClient = useQueryClient()

const days = ref('14')
const note = ref('')
const error = ref<string | null>(null)

const grant = useMutation({
  mutationFn: (v: { days: number; note: string | null }) =>
    api.admin.grantTrial(props.company.id, v.days, v.note),
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
})

async function submit(): Promise<void> {
  const text = days.value.trim()
  const count = DIGITS_ONLY.test(text) ? parseInt(text, 10) : NaN
  if (!(count >= MIN_DAYS && count <= MAX_DAYS)) {
    error.value = t('admin.company.trial.daysInvalid')
    return
  }
  error.value = null
  const ok = await confirm({
    title: t('admin.company.trial.confirmTitle'),
    description: t('admin.company.trial.confirmDescription', {
      old: formatDate(props.company.subscriptionEndsOn),
      new: formatDate(extendedEndsOn(props.company.subscriptionEndsOn, count)),
    }),
    confirmLabel: t('admin.company.trial.submit'),
    cancelLabel: t('common.cancel'),
  })
  if (!ok) return
  try {
    const endsOn = await grant.mutateAsync({ days: count, note: note.value.trim() || null })
    toast.success(t('admin.company.trial.done', { date: formatDate(endsOn) }))
    note.value = ''
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}
</script>

<template>
  <Card class="gap-4 p-5">
    <h2 class="text-foreground text-base font-semibold">{{ $t('admin.company.trial.title') }}</h2>
    <form
      class="grid gap-4 sm:grid-cols-[10rem_1fr_auto] sm:items-end"
      novalidate
      @submit.prevent="submit"
    >
      <div class="space-y-1.5">
        <Label for="trial-days">{{ $t('admin.company.trial.days') }}</Label>
        <Input id="trial-days" v-model="days" inputmode="numeric" autocomplete="off" />
      </div>
      <div class="space-y-1.5">
        <Label for="trial-note">{{ $t('admin.company.trial.note') }}</Label>
        <Input id="trial-note" v-model="note" maxlength="500" autocomplete="off" />
      </div>
      <Button type="submit" :disabled="grant.isPending.value">
        {{ $t('admin.company.trial.submit') }}
      </Button>
    </form>
    <p v-if="error" class="text-destructive text-xs">{{ error }}</p>
  </Card>
</template>
