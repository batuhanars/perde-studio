<script setup lang="ts">
import { MapPin, MessageCircle, Phone } from 'lucide-vue-next'
import type { Customer } from '@shared/domain/customer'
import { whatsappUrl } from '@shared/documents/sendLinks'

/** Ara / WhatsApp / Yol Tarifi. Telefonu ya da adresi olmayanda o düğme yok. */
const props = defineProps<{ customer: Customer }>()

const mapUrl = computed(
  () =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(props.customer.address ?? '')}`,
)
</script>

<template>
  <div v-if="customer.phone || customer.address" class="flex gap-2">
    <template v-if="customer.phone">
      <Button as-child variant="outline" class="h-12 min-w-0 flex-1 gap-1.5 px-2">
        <a :href="`tel:${customer.phone}`">
          <Phone aria-hidden="true" />{{ $t('light.contact.call') }}
        </a>
      </Button>
      <Button as-child variant="outline" class="h-12 min-w-0 flex-1 gap-1.5 px-2">
        <a :href="whatsappUrl(customer.phone, '')" target="_blank" rel="noopener">
          <MessageCircle aria-hidden="true" />WhatsApp
        </a>
      </Button>
    </template>
    <Button
      v-if="customer.address"
      as-child
      variant="outline"
      class="h-12 min-w-0 flex-1 gap-1.5 px-2"
    >
      <a :href="mapUrl" target="_blank" rel="noopener">
        <MapPin aria-hidden="true" />{{ $t('light.contact.directions') }}
      </a>
    </Button>
  </div>
</template>
