<script setup lang="ts">
import AccountDeletionSection from './components/AccountDeletionSection.vue'
import AccountExportCard from './components/AccountExportCard.vue'
import AccountNotificationsSection from './components/AccountNotificationsSection.vue'
import AccountPersonCard from './components/AccountPersonCard.vue'
import AccountShopSection from './components/AccountShopSection.vue'
import AccountSubscriptionCard from './components/AccountSubscriptionCard.vue'
import SecondStepCard from './components/SecondStepCard.vue'

/** Hesabım: Abonelik → Firma bilgileri → Kişi ve parola → Bildirim tercihleri → Dışa aktarım → Hesap silme. */
const { status, isSystemAdmin } = storeToRefs(useAuthStore())
</script>

<template>
  <!-- Formlu kartlar okunur genişlikte kalır; geniş ekranda iki sütuna dizilir. -->
  <div class="max-w-3xl space-y-6 xl:max-w-none">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('accountPage.title') }}</h1>
    <!-- Firması olmayan sistem yöneticisi yalnız "Kişi ve parola"yı görür. -->
    <div class="grid items-start gap-6 xl:grid-cols-2">
      <div class="min-w-0 space-y-6">
        <AccountSubscriptionCard v-if="status" :status="status" />
        <AccountShopSection v-if="status" />
        <AccountPersonCard />
        <SecondStepCard v-if="isSystemAdmin" />
      </div>
      <div class="min-w-0 space-y-6">
        <AccountNotificationsSection v-if="status" />
        <DevicePushCard v-if="status" />
        <AccountExportCard v-if="status" :company-name="status.companyName" />
        <AccountDeletionSection />
      </div>
    </div>
  </div>
</template>
