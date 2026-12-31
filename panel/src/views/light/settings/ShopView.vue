<script setup lang="ts">
import AccountShopSection from '@/views/account/components/AccountShopSection.vue'
import LightPage from '../components/LightPage.vue'

/** Firma Bilgileri: Hesabım'daki kart ve form, aynı yetkiyle. */
</script>

<template>
  <LightPage :title="$t('light.settings.shop')" :back="{ name: 'settings' }">
    <div data-light-wrapped>
      <AccountShopSection />
    </div>
  </LightPage>
</template>
