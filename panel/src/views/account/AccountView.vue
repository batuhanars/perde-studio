<script setup lang="ts">
import AccountDeletionSection from './components/AccountDeletionSection.vue'
import AccountExportCard from './components/AccountExportCard.vue'
import AccountNotificationsSection from './components/AccountNotificationsSection.vue'
import AccountPersonCard from './components/AccountPersonCard.vue'
import AccountShopSection from './components/AccountShopSection.vue'
import AccountSubscriptionCard from './components/AccountSubscriptionCard.vue'

/** Hesabım: Abonelik → Firma bilgileri → Kişi ve parola → Bildirim tercihleri → Dışa aktarım → Hesap silme. */
const { status } = storeToRefs(useAuthStore())
</script>

<template>
  <!-- Hesap sayfası formlu kartlar içerir: okunur genişlikte kalır. -->
  <div class="max-w-3xl space-y-6">
    <h1 class="text-foreground text-2xl font-bold tracking-tight">{{ $t('accountPage.title') }}</h1>
    <!-- Firması olmayan sistem yöneticisi yalnız "Kişi ve parola"yı görür. -->
    <AccountSubscriptionCard v-if="status" :status="status" />
    <AccountShopSection v-if="status" />
    <AccountPersonCard />
    <AccountNotificationsSection v-if="status" />
    <AccountExportCard v-if="status" :company-name="status.companyName" />
    <AccountDeletionSection />
  </div>
</template>
