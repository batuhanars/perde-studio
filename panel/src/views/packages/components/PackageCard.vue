<script lang="ts">
/** ready: seçilebilir. pending: bekleyen bildirim var. no-billing: IBAN boş, firma bize yazar. */
export type SelectState = 'loading' | 'ready' | 'pending' | 'no-billing'
</script>

<script setup lang="ts">
import { Check } from 'lucide-vue-next'
import type { PlanInfo } from '@/types/api'
import { formatCurrency, formatDate } from '@/lib/format'

const props = defineProps<{
  plan: PlanInfo
  current: boolean
  selectState: SelectState
  /** Yalnız deneme kartı: deneme sürüyorsa kalan gün ve bitiş, bittiyse `null`. */
  trial?: { days: number; endsOn: string } | null
  /** Ücretli kartlarda: deneme sürerken "kalan süre korunur" notu. */
  keepTrialNote?: boolean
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

    <div v-if="plan.priceTry > 0" class="mt-auto space-y-1.5">
      <Button v-if="selectState === 'ready'" class="w-full" as-child>
        <RouterLink :to="{ name: 'package-pay', params: { code: plan.code } }">
          {{ $t('packages.select') }}
        </RouterLink>
      </Button>
      <Button v-else-if="selectState === 'no-billing'" class="w-full" as-child>
        <RouterLink :to="{ name: 'support', query: { new: '1', plan: plan.code } }">
          {{ $t('packages.contactForPayment') }}
        </RouterLink>
      </Button>
      <Button v-else class="w-full" disabled>{{ $t('packages.select') }}</Button>
      <p v-if="selectState === 'no-billing'" class="text-muted-foreground text-center text-xs">
        {{ $t('packages.contactForPaymentHint') }}
      </p>
      <p v-else-if="keepTrialNote" class="text-muted-foreground text-center text-xs">
        {{ $t('packages.keepTrial') }}
      </p>
    </div>
  </Card>
</template>
