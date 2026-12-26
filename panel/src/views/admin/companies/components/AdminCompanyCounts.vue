<script setup lang="ts">
import { Activity, CalendarClock, ClipboardList, Users } from 'lucide-vue-next'
import type { AdminCompanyDetail } from '@/types/api'
import { showsExpiry } from '@/lib/accountCard'
import { daysBetween, istanbulToday } from '@/lib/dates'
import { formatDate, formatNumber } from '@/lib/format'

/** Firma sayfasının üst kartları: kalan süre ve sayılar (müşteri adı ve sipariş içeriği yok). */
const props = defineProps<{ company: AdminCompanyDetail }>()

const { t } = useI18n()
const usage = useCompanyUsage()
const current = computed(() => usage.byCompany.value.get(props.company.id))
/** Bitiş günü dahil; 0 ve altı = bitti. */
const remaining = computed(() => daysBetween(istanbulToday(), props.company.subscriptionEndsOn) + 1)
const whole = (value: number) => formatNumber(Math.round(value))
/** Süresiz hesapta gün sayısı anlamsız; yalnız bitiş yaklaşınca yazılır (firmanın Hesabım ekranıyla aynı kural). */
const dated = computed(() => showsExpiry(props.company.planCode, remaining.value))
function daysText(value: number): string {
  if (!dated.value) return t('admin.plan.paid')
  return remaining.value > 0
    ? t('admin.company.daysValue', { days: whole(value) })
    : t('admin.company.endedValue')
}
</script>

<template>
  <section class="space-y-2">
    <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard
        :label="$t('admin.company.remaining')"
        :value="Math.max(0, remaining)"
        :format="daysText"
        :icon="CalendarClock"
      >
        <p>{{ $t('admin.company.ends') }}: {{ formatDate(company.subscriptionEndsOn) }}</p>
      </StatCard>
      <Card class="h-full gap-0 p-5">
        <div class="flex items-center justify-between gap-3">
          <p class="text-muted-foreground min-w-0 text-sm font-medium">
            {{ $t('admin.usage.lastUsed') }}
          </p>
          <span
            class="bg-primary/10 text-primary flex size-8 shrink-0 items-center justify-center rounded-lg"
            aria-hidden="true"
          >
            <Activity class="size-4" />
          </span>
        </div>
        <p class="text-foreground mt-2 text-2xl font-bold tracking-tight">
          <LastUsed v-if="usage.query.isSuccess.value" :at="current?.lastUsedAt" />
          <template v-else>—</template>
        </p>
        <p class="text-muted-foreground mt-1 text-xs">
          {{ $t('admin.usage.lastOrder') }}: {{ formatDate(current?.lastOrderAt) }}
        </p>
      </Card>
      <StatCard
        :label="$t('admin.company.customers')"
        :value="company.counts.customers"
        :format="whole"
        :icon="Users"
      />
      <StatCard
        :label="$t('admin.company.orders')"
        :value="company.counts.orders"
        :format="whole"
        :icon="ClipboardList"
      >
        <p>{{ $t('admin.company.ordersCreated') }}: {{ company.counts.ordersCreated }}</p>
      </StatCard>
    </div>
    <p class="text-muted-foreground text-xs">{{ $t('admin.company.privacy') }}</p>
  </section>
</template>
