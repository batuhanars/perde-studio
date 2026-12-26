<script setup lang="ts">
import { CalendarClock, ClipboardList, FilePlus2, Users } from 'lucide-vue-next'
import type { AdminCompanyDetail } from '@/types/api'
import { showsExpiry } from '@/lib/accountCard'
import { daysBetween, istanbulToday } from '@/lib/dates'
import { formatDate, formatNumber } from '@/lib/format'

/** Firma sayfasının üst kartları: kalan süre ve sayılar (müşteri adı ve sipariş içeriği yok). */
const props = defineProps<{ company: AdminCompanyDetail }>()

const { t } = useI18n()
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
      />
      <StatCard
        :label="$t('admin.company.ordersCreated')"
        :value="company.counts.ordersCreated"
        :format="whole"
        :icon="FilePlus2"
      />
    </div>
    <p class="text-muted-foreground text-xs">{{ $t('admin.company.privacy') }}</p>
  </section>
</template>
