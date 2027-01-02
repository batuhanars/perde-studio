<script setup lang="ts">
import HomeExpiryNotice from '@/views/home/components/HomeExpiryNotice.vue'
import HomeInactiveBanner from '@/views/home/components/HomeInactiveBanner.vue'
import HomeStateNotice from '@/views/home/components/HomeStateNotice.vue'

/** Ana sayfadaki uyarılar (aynı bileşenler). */
const auth = useAuthStore()
const { status, usage, statusState } = storeToRefs(auth)
const { t } = useI18n()
const { current: deletion } = useAccountDeletion()
const { days, expiring } = useExpiryNotice(status, usage)
</script>

<template>
  <div class="space-y-3 empty:hidden">
    <HomeInactiveBanner v-if="status && !status.active" />
    <DeletionPendingNotice v-if="deletion.data.value" :request="deletion.data.value" />

    <SyncConflictNotice />

    <LoadingSkeleton v-if="statusState === 'loading'" variant="card" />
    <div v-else-if="statusState === 'error'" class="space-y-3">
      <AlertMessage variant="error">{{ t('home.statusError') }}</AlertMessage>
      <Button variant="outline" class="h-11" @click="auth.loadStatus()">
        {{ t('common.retry') }}
      </Button>
    </div>
    <p v-else-if="statusState === 'ready' && !status" class="text-muted-foreground text-sm">
      {{ t('home.noCompany') }}
    </p>

    <HomeExpiryNotice v-if="status && expiring" :status="status" :days="days" />
    <HomeStateNotice v-if="status && usage" :status="status" :usage="usage" />
  </div>
</template>
