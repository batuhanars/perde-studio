<script setup lang="ts">
import HomeInactiveBanner from './components/HomeInactiveBanner.vue'
import HomeReport from './components/HomeReport.vue'
import HomeSummary from './components/HomeSummary.vue'
import { PLAY_LIVE, PLAY_URL } from '@/lib/appLinks'

const auth = useAuthStore()
const { status, usage, statusState } = storeToRefs(auth)
const { t } = useI18n()
const { current: deletion } = useAccountDeletion()
</script>

<template>
  <div class="space-y-6">
    <!-- Şerit yalnız kişi pasifse: aboneliği olmamak ücretsiz pakettir, pasiflik değil. -->
    <HomeInactiveBanner v-if="status && !status.active" />

    <DeletionPendingNotice v-if="deletion.data.value" :request="deletion.data.value" />

    <div v-if="statusState === 'loading'" class="text-muted-foreground text-sm">
      {{ t('common.loading') }}
    </div>

    <div v-else-if="statusState === 'error'" class="space-y-3">
      <AlertMessage variant="error">{{ t('home.statusError') }}</AlertMessage>
      <Button variant="outline" @click="auth.loadStatus()">{{ t('common.retry') }}</Button>
    </div>

    <HomeSummary v-else-if="status" :status="status" :usage="usage" />

    <p v-else-if="statusState === 'ready'" class="text-muted-foreground text-sm">
      {{ t('home.noCompany') }}
    </p>

    <HomeReport v-if="status" />

    <Card v-if="PLAY_LIVE" class="gap-1 p-4">
      <p class="text-muted-foreground text-sm">{{ t('home.getAppHint') }}</p>
      <a
        :href="PLAY_URL"
        target="_blank"
        rel="noopener"
        class="text-primary text-sm font-medium underline underline-offset-4"
      >
        {{ t('home.getApp') }}
      </a>
    </Card>
  </div>
</template>
