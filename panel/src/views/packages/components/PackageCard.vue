<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import type { PlanInfo } from '@/types/api'
import { formatCurrency, formatDate } from '@/lib/format'

const props = defineProps<{
  plan: PlanInfo
  current: boolean
  /** Yalnız deneme kartı: deneme sürüyorsa kalan gün ve bitiş, bittiyse `null`. */
  trial?: { days: number; endsOn: string } | null
}>()

const isTrialCard = computed(() => props.plan.code === 'trial')

const { t } = useI18n()

const price = computed(() => {
  if (props.plan.priceTry === 0) return t('packages.free')
  const amount = formatCurrency(props.plan.priceTry)
  return props.plan.code === 'yearly'
    ? t('packages.perYear', { price: amount })
    : t('packages.perMonth', { price: amount })
})
</script>

<template>
  <Card :class="['gap-4 p-5', current ? 'border-primary border-2' : '']">
    <div class="flex items-start justify-between gap-2">
      <h2 class="text-foreground text-lg font-semibold break-words">{{ plan.name }}</h2>
      <Badge v-if="current" variant="secondary" class="shrink-0">
        {{ $t('packages.current') }}
      </Badge>
    </div>

    <div class="space-y-1">
      <p class="text-foreground text-2xl font-bold tracking-tight">{{ price }}</p>
      <p v-if="plan.description" class="text-primary text-sm font-semibold break-words">
        {{ plan.description }}
      </p>
    </div>

    <ul class="text-foreground space-y-2 text-sm">
      <li v-for="feature in plan.features" :key="feature" class="flex items-start gap-2">
        <Check class="text-primary mt-0.5 size-4 shrink-0" aria-hidden="true" />
        <span class="min-w-0 break-words">{{ feature }}</span>
      </li>
    </ul>

    <p v-if="isTrialCard && trial" class="text-foreground mt-auto text-sm font-medium">
      {{ $t('packages.trialUntil', { date: formatDate(trial.endsOn), days: trial.days }) }}
    </p>

    <Button v-if="plan.priceTry > 0" class="mt-auto w-full" as-child>
      <RouterLink :to="{ name: 'support', query: { new: '1', plan: plan.code } }">
        {{ $t('packages.contact') }}
      </RouterLink>
    </Button>
  </Card>
</template>
