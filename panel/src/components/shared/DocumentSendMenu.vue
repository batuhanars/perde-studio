<script setup lang="ts">
import { mailtoUrl, whatsappUrl } from '@shared/documents/sendLinks'

/**
 * "Gönder" menüsü (Teslim Revize BH3): WhatsApp (`wa.me`) ve e-posta (`mailto`) yeni sekmede/uygulamada açılır.
 * Dosya eklenemez; ipucu PDF'in önce Yazdır ile alınmasını söyler. Açıldıktan hemen sonra `sent` yayar.
 */
const props = defineProps<{
  phone: string | null
  email: string | null
  subject: string
  body: string
  disabled?: boolean
}>()
const emit = defineEmits<{ sent: [] }>()

function openWhatsapp(): void {
  window.open(whatsappUrl(props.phone, props.body), '_blank', 'noopener')
  emit('sent')
}

function openMail(): void {
  // `mailto:` yeni sekme açmaz; varsayılan e-posta uygulamasına devredilir.
  window.location.href = mailtoUrl(props.email, props.subject, props.body)
  emit('sent')
}
</script>

<template>
  <DropdownMenu>
    <DropdownMenuTrigger as-child>
      <Button variant="outline" :disabled="disabled">{{
        $t('records.document.send.button')
      }}</Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-72">
      <DropdownMenuItem @select="openWhatsapp">{{
        $t('records.document.send.whatsapp')
      }}</DropdownMenuItem>
      <DropdownMenuItem @select="openMail">{{
        $t('records.document.send.email')
      }}</DropdownMenuItem>
      <DropdownMenuSeparator />
      <p class="text-muted-foreground px-2 py-1.5 text-xs">
        {{ $t('records.document.send.hint') }}
      </p>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
