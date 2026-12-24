<script setup lang="ts">
/** Belge başlığı için firma adı yok: ad Hesabım sayfasından girilir. */
</script>

<template>
  <p class="text-muted-foreground text-sm">
    {{ $t('records.document.shopNameMissing') }}
    <RouterLink :to="{ name: 'account' }" class="text-primary underline">
      {{ $t('records.document.shopNameLink') }}
    </RouterLink>
  </p>
</template>
