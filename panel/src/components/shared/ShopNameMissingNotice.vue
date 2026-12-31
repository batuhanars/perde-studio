<script setup lang="ts">
/** Belge başlığı için firma adı yok: tam panelde Hesabım'a, telefonda Firma Bilgileri sayfasına gider. */
const { isLight } = usePanelView()
</script>

<template>
  <p class="text-muted-foreground text-sm">
    {{ $t(isLight ? 'light.settings.shopName.missing' : 'records.document.shopNameMissing') }}
    <RouterLink
      :to="{ name: isLight ? 'settings-shop' : 'account' }"
      class="text-primary underline"
      :class="isLight && 'flex min-h-11 items-center font-semibold'"
    >
      {{ $t(isLight ? 'light.settings.shopName.link' : 'records.document.shopNameLink') }}
    </RouterLink>
  </p>
</template>
