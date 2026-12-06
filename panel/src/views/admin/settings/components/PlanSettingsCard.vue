<script setup lang="ts">
import { useMutation, useQueryClient } from '@tanstack/vue-query'
import { toast } from 'vue-sonner'
import type { AdminPlan } from '@/types/api'
import { api } from '@/lib/api'
import { MAX_AMOUNT, amountToInput, parseAmount } from '@/lib/money'

const DIGITS_ONLY = /^\d+$/

const props = defineProps<{ plan: AdminPlan }>()

const { t } = useI18n()
const { messageFor } = useErrorMessage()
const queryClient = useQueryClient()

const isFree = computed(() => props.plan.code === 'free')

const name = ref(props.plan.name)
const description = ref(props.plan.description ?? '')
const features = ref(props.plan.features.join('\n'))
const price = ref(amountToInput(props.plan.priceTry))
const duration = ref(props.plan.durationDays?.toString() ?? '')
const limit = ref(props.plan.orderLimit?.toString() ?? '')
const active = ref(props.plan.active)
const errors = ref<Record<string, string>>({})

const save = useMutation({
  mutationFn: (input: Parameters<typeof api.admin.updatePlan>[0]) => api.admin.updatePlan(input),
  onSettled: () => queryClient.invalidateQueries({ queryKey: ['admin', 'plans'] }),
})

function positiveInt(text: string): number | null {
  const trimmed = text.trim()
  if (!DIGITS_ONLY.test(trimmed)) return null
  const value = parseInt(trimmed, 10)
  return value >= 1 ? value : null
}

async function submit(): Promise<void> {
  const priceValue = parseAmount(price.value)
  const durationValue = isFree.value ? null : positiveInt(duration.value)
  const limitValue = isFree.value ? positiveInt(limit.value) : null
  const next: Record<string, string> = {}
  if (name.value.trim() === '') next.name = t('admin.settings.nameRequired')
  if (priceValue === null || priceValue < 0 || priceValue > MAX_AMOUNT) {
    next.price = t('admin.settings.priceInvalid')
  }
  if (!isFree.value && durationValue === null) next.duration = t('admin.settings.durationInvalid')
  if (isFree.value && limitValue === null) next.limit = t('admin.settings.limitInvalid')
  errors.value = next
  if (Object.keys(next).length > 0 || priceValue === null) return

  try {
    await save.mutateAsync({
      code: props.plan.code,
      name: name.value.trim(),
      description: description.value.trim() || null,
      features: features.value
        .split('\n')
        .map((f) => f.trim())
        .filter(Boolean),
      priceTry: priceValue,
      durationDays: durationValue,
      orderLimit: limitValue,
      active: isFree.value ? true : active.value,
    })
    toast.success(t('admin.settings.saved'))
  } catch (err) {
    toast.error(messageFor(err, 'admin.errors'))
  }
}
</script>

<template>
  <Card class="gap-4 p-5">
    <h2 class="text-foreground text-base font-semibold">{{ $t(`admin.plan.${plan.code}`) }}</h2>
    <form class="space-y-4" novalidate @submit.prevent="submit">
      <div class="grid gap-4 sm:grid-cols-2">
        <div class="space-y-1.5">
          <Label :for="`plan-name-${plan.code}`">{{ $t('admin.settings.name') }}</Label>
          <Input :id="`plan-name-${plan.code}`" v-model="name" maxlength="80" autocomplete="off" />
          <p v-if="errors.name" class="text-destructive text-xs">{{ errors.name }}</p>
        </div>
        <div class="space-y-1.5">
          <Label :for="`plan-price-${plan.code}`">{{ $t('admin.settings.price') }}</Label>
          <Input
            :id="`plan-price-${plan.code}`"
            v-model="price"
            inputmode="decimal"
            autocomplete="off"
          />
          <p v-if="errors.price" class="text-destructive text-xs">{{ errors.price }}</p>
        </div>
        <div v-if="!isFree" class="space-y-1.5">
          <Label :for="`plan-duration-${plan.code}`">{{ $t('admin.settings.duration') }}</Label>
          <Input
            :id="`plan-duration-${plan.code}`"
            v-model="duration"
            inputmode="numeric"
            autocomplete="off"
          />
          <p v-if="errors.duration" class="text-destructive text-xs">{{ errors.duration }}</p>
        </div>
        <div v-else class="space-y-1.5">
          <Label :for="`plan-limit-${plan.code}`">{{ $t('admin.settings.limit') }}</Label>
          <Input
            :id="`plan-limit-${plan.code}`"
            v-model="limit"
            inputmode="numeric"
            autocomplete="off"
          />
          <p v-if="errors.limit" class="text-destructive text-xs">{{ errors.limit }}</p>
        </div>
      </div>

      <div class="space-y-1.5">
        <Label :for="`plan-desc-${plan.code}`">{{ $t('admin.settings.description') }}</Label>
        <Input
          :id="`plan-desc-${plan.code}`"
          v-model="description"
          maxlength="300"
          autocomplete="off"
        />
      </div>

      <div class="space-y-1.5">
        <Label :for="`plan-features-${plan.code}`">{{ $t('admin.settings.features') }}</Label>
        <textarea
          :id="`plan-features-${plan.code}`"
          v-model="features"
          rows="4"
          class="border-input dark:bg-input/30 focus-visible:border-primary focus-visible:ring-ring w-full rounded-md border bg-transparent px-3 py-2 text-base shadow-xs outline-none focus-visible:ring-3 md:text-sm"
        />
      </div>

      <div class="flex flex-wrap items-center justify-between gap-3">
        <div v-if="!isFree" class="flex items-center gap-2">
          <Switch :id="`plan-active-${plan.code}`" v-model="active" />
          <Label :for="`plan-active-${plan.code}`">{{ $t('admin.settings.active') }}</Label>
        </div>
        <span v-else />
        <Button type="submit" :disabled="save.isPending.value">{{
          $t('admin.settings.save')
        }}</Button>
      </div>
    </form>
  </Card>
</template>
