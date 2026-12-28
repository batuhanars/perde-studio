<script setup lang="ts">
import { Plus } from 'lucide-vue-next'

/** Yeni İş sayfasını açar; yazma yetkisi yoksa (salt okunur abonelik, çalışan) görünmez. */
const { canWrite } = useOwnerWrite()
</script>

<template>
  <Button v-if="canWrite" as-child class="h-11 shrink-0">
    <RouterLink :to="{ name: 'newJob' }">
      <Plus aria-hidden="true" />{{ $t('records.customerForm.newOrder') }}
    </RouterLink>
  </Button>
</template>
