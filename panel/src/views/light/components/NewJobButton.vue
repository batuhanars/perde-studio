<script setup lang="ts">
import { Plus } from 'lucide-vue-next'

/** İşler listesinin üstündeki kesik çizgili düğme; yazma yetkisi yoksa (salt okunur abonelik, çalışan) görünmez. */
const { canWrite } = useOwnerWrite()
</script>

<template>
  <Button
    v-if="canWrite"
    as-child
    variant="outline"
    class="text-primary h-12 w-full rounded-xl border-[1.5px] border-dashed font-bold"
  >
    <RouterLink :to="{ name: 'newJob' }">
      <Plus aria-hidden="true" />{{ $t('records.customerForm.newOrder') }}
    </RouterLink>
  </Button>
</template>
