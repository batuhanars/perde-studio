<script setup lang="ts">
import type { AccountStatus } from '@/types/api'
import { daysLeft, remainingDays } from '@/lib/account'
import { planAction, planLabelKey, showsExpiry, subscriptionTone } from '@/lib/accountCard'
import { formatDate } from '@/lib/format'

/** Abonelik kartı: paket, bitiş, kalan gün (sunucu saati), paket düğmesi. */
const props = defineProps<{ status: AccountStatus }>()

const auth = useAuthStore()
const { usage } = storeToRefs(auth)
const isFirstHundred = useFirstHundred()

// `days` uyarı eşiği için (0 = bitiş günü), `remaining` ekranda yazılan sayı.
const days = computed(() => daysLeft(props.status))
const remaining = computed(() => remainingDays(props.status))
const expiryShown = computed(
  () => usage.value !== null && showsExpiry(usage.value.planCode, remaining.value),
)
const tone = computed(() =>
  usage.value ? subscriptionTone(days.value, usage.value.status) : 'calm',
)
const toneClass = computed(
  () =>
    ({
      calm: '',
      warning: 'border-alert-warning-border',
      error: 'border-alert-error-border',
    })[tone.value],
)

const retrying = ref(false)
async function retry(): Promise<void> {
  retrying.value = true
  await auth.reloadUsage()
  retrying.value = false
}
</script>

<template>
  <Card :class="['gap-4 p-5', toneClass]">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 class="text-muted-foreground text-xs font-bold tracking-widest uppercase">
        {{ $t('accountPage.subscription.title') }}
      </h2>
      <FirstHundredBadge v-if="isFirstHundred" :data-tip="$t('firstHundred.tip')" />
    </div>

    <div v-if="!usage" class="space-y-2">
      <p class="text-sm">{{ $t('accountPage.subscription.unavailable') }}</p>
      <Button variant="outline" :disabled="retrying" @click="retry">{{
        $t('common.retry')
      }}</Button>
    </div>

    <template v-else>
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div class="space-y-1">
          <p class="text-foreground text-xl font-bold">{{ $t(planLabelKey(usage.planCode)) }}</p>
          <p v-if="expiryShown" class="text-muted-foreground text-sm">
            {{
              $t('accountPage.subscription.endsOn', {
                date: formatDate(usage.subscriptionEndsOn),
              })
            }}
          </p>
          <p v-if="expiryShown && remaining > 0" class="text-foreground text-sm font-semibold">
            {{ $t('accountPage.subscription.daysLeft', { count: remaining }) }}
          </p>
        </div>
        <Button :variant="tone === 'calm' ? 'outline' : 'default'" as-child>
          <RouterLink :to="{ name: 'packages' }">
            {{ $t(`accountPage.subscription.${planAction(usage.planCode, usage.status)}`) }}
          </RouterLink>
        </Button>
      </div>

      <p v-if="usage.status === 'read_only'" class="text-sm">{{ $t('home.readOnly') }}</p>
      <p v-else-if="usage.status === 'grace'" class="text-sm">
        {{
          $t('home.grace', {
            date: formatDate(usage.subscriptionEndsOn),
            readOnlyFrom: formatDate(usage.readOnlyFrom),
          })
        }}
      </p>
    </template>
  </Card>
</template>
