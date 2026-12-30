<script setup lang="ts">
import { Phone } from 'lucide-vue-next'

/** Takvim satırının "ara" düğmesi. */
defineProps<{ name: string; phone: string }>()
const { t } = useI18n()
</script>

<template>
  <Button as-child variant="outline" class="text-primary size-11 shrink-0 rounded-xl">
    <a :href="`tel:${phone}`" :aria-label="t('light.contact.callName', { name })">
      <Phone aria-hidden="true" />
    </a>
  </Button>
</template>
