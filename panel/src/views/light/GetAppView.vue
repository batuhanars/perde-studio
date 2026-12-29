<script setup lang="ts">
import { LogOut } from 'lucide-vue-next'
import { formatOrderNumber } from '@shared/domain/order'
import { usePendingMeasures } from '@/composables/usePendingMeasures'
import { PLAY_URL } from '@/lib/appLinks'

/** Android telefonda panelin tek ekranı: uygulamaya yönlendirir; gönderilmemiş ölçü varsa önce onu gösterir. */
const auth = useAuthStore()
const router = useRouter()
const { t } = useI18n()
const companyData = useCompanyData()
const { orderIds, reasons, describe, drop, confirmSignOut } = usePendingMeasures()

const pending = computed(() =>
  orderIds.value.map((id) => {
    const order = companyData.data.value?.orders.find((o) => o.id === id)
    const customer = companyData.data.value?.customers.find((c) => c.id === order?.customerId)
    const name = order
      ? `${t('light.jobs.number', { number: formatOrderNumber(order.number) })} · ${customer?.name ?? '—'}`
      : null
    return { id, order, name }
  }),
)

async function logout(): Promise<void> {
  if (!(await confirmSignOut())) return
  await auth.logout()
  await router.push({ name: 'login' })
}
</script>

<template>
  <div class="flex min-h-full flex-col justify-center gap-6 p-6 text-center">
    <section v-if="pending.length > 0" class="space-y-3 rounded-xl border p-4" role="status">
      <p class="font-semibold">{{ t('getApp.pending') }}</p>
      <div v-for="item in pending" :key="item.id" class="space-y-2">
        <p v-if="pending.length > 1 && item.name" class="text-muted-foreground text-sm">
          {{ item.name }}
        </p>
        <p v-if="reasons[item.id] !== undefined" class="text-sm">
          {{ describe(item.id, item.order) }}
        </p>
        <Button class="h-12 w-full" as-child>
          <RouterLink :to="{ name: 'order-measure', params: { id: item.id } }">
            {{ t('getApp.openMeasure') }}
          </RouterLink>
        </Button>
        <Button
          v-if="reasons[item.id] !== undefined"
          variant="outline"
          class="h-11 w-full"
          @click="drop(item.id)"
        >
          {{ t('light.measure.pending.drop') }}
        </Button>
      </div>
    </section>

    <img src="/logo-badge.png" alt="" width="80" height="80" class="mx-auto size-20 rounded-2xl" />
    <div class="space-y-3">
      <h1 class="text-foreground text-2xl font-bold text-balance">{{ t('getApp.title') }}</h1>
      <p class="text-muted-foreground text-balance">{{ t('getApp.text') }}</p>
    </div>

    <div class="space-y-2">
      <Button class="h-12 w-full" :variant="pending.length > 0 ? 'outline' : 'default'" as-child>
        <a :href="PLAY_URL" target="_blank" rel="noopener">{{ t('getApp.download') }}</a>
      </Button>
      <RouterLink
        :to="{ name: 'account' }"
        class="text-primary flex min-h-11 items-center justify-center underline underline-offset-4"
      >
        {{ t('getApp.account') }}
      </RouterLink>
      <RouterLink
        v-if="auth.isSystemAdmin"
        :to="{ name: 'admin-home' }"
        class="text-primary flex min-h-11 items-center justify-center underline underline-offset-4"
      >
        {{ t('nav.groups.admin') }}
      </RouterLink>
      <Button variant="ghost" class="text-destructive h-11 w-full" @click="logout">
        <LogOut aria-hidden="true" />{{ t('auth.logout') }}
      </Button>
    </div>
  </div>
</template>
