<script setup lang="ts">
import { notifySuccess } from '@/lib/notify'
import { useQueryClient } from '@tanstack/vue-query'
import type { PlanInfo } from '@/types/api'
import { api } from '@/lib/api'
import { classifyError } from '@/lib/errors'
import { MAX_AMOUNT, amountToInput, parseAmount } from '@/lib/money'

const MAX_NOTE_LENGTH = 200

const props = defineProps<{ plan: PlanInfo }>()

const { t, te } = useI18n()
const queryClient = useQueryClient()

const amountInput = ref(amountToInput(props.plan.priceTry))
const note = ref('')
const amountError = ref<string | null>(null)
const submitError = ref<string | null>(null)
const submitting = ref(false)

async function submit(): Promise<void> {
  submitError.value = null
  const amount = parseAmount(amountInput.value)
  amountError.value =
    amount === null || amount <= 0 || amount > MAX_AMOUNT ? t('packages.pay.amountInvalid') : null
  if (amount === null || amountError.value) return

  submitting.value = true
  try {
    await api.billing.reportPayment(props.plan.code, amount, note.value.trim() || null)
    notifySuccess(t('feedback.noticeSent'))
    // Bekleyen bildirim oluştu: sayfa durum kartına döner.
    await queryClient.invalidateQueries({ queryKey: ['billing', 'payments'] })
  } catch (err) {
    const key = `packages.pay.errors.${classifyError(err)}`
    submitError.value = t(te(key) ? key : 'packages.pay.errors.unknown')
    if (classifyError(err) === 'pending_exists') {
      await queryClient.invalidateQueries({ queryKey: ['billing', 'payments'] })
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form class="space-y-4" novalidate @submit.prevent="submit">
    <div class="space-y-1.5">
      <Label for="pay-amount">{{ $t('packages.pay.amountLabel') }}</Label>
      <Input
        id="pay-amount"
        v-model="amountInput"
        inputmode="decimal"
        autocomplete="off"
        :class="amountError ? 'border-destructive' : ''"
      />
      <p v-if="amountError" class="text-destructive text-xs">{{ amountError }}</p>
    </div>

    <div class="space-y-1.5">
      <Label for="pay-note">{{ $t('packages.pay.noteLabel') }}</Label>
      <textarea
        id="pay-note"
        :placeholder="$t('examples.note')"
        v-model="note"
        :maxlength="MAX_NOTE_LENGTH"
        rows="3"
        class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
      />
      <p class="text-muted-foreground text-right text-xs">
        {{ note.length }} / {{ MAX_NOTE_LENGTH }}
      </p>
    </div>

    <AlertMessage v-if="submitError" variant="error">{{ submitError }}</AlertMessage>

    <Button type="submit" class="w-full font-semibold" :disabled="submitting">
      {{ $t('packages.pay.submit') }}
    </Button>
  </form>
</template>
