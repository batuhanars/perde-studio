<script setup lang="ts">
import HomeInactiveBanner from './components/HomeInactiveBanner.vue'
import HomeSummary from './components/HomeSummary.vue'

const auth = useAuthStore()
const { status, statusState, isActive } = storeToRefs(auth)
const { t } = useI18n()
</script>

<template>
  <div class="mx-auto w-full max-w-3xl space-y-6">
    <HomeInactiveBanner v-if="status && !isActive" />

    <div v-if="statusState === 'loading'" class="text-muted-foreground text-sm">
      {{ t('common.loading') }}
    </div>

    <div v-else-if="statusState === 'error'" class="space-y-3">
      <p role="alert" class="text-destructive text-sm">{{ t('home.statusError') }}</p>
      <Button variant="outline" @click="auth.loadStatus()">{{ t('common.retry') }}</Button>
    </div>

    <HomeSummary v-else-if="status" :status="status" />

    <p v-else-if="statusState === 'ready'" class="text-muted-foreground text-sm">
      {{ t('home.noCompany') }}
    </p>
  </div>
</template>
