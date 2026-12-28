<script setup lang="ts">
import { mailtoUrl, whatsappUrl } from '@shared/documents/sendLinks'

/**
 * "Gönder" menüsü. Menü açılınca PDF hazırlanır; seçim anında dosya hazır olmalı, çünkü tarayıcı paylaşma ekranını ancak
 * dokunuşun kendisinde açar. Dokunmatikte dosya telefonun paylaşma ekranına gider (WhatsApp ve kişi orada seçilir).
 * Bilgisayarda dosya iner ve sohbet açılır: `wa.me` ve `mailto` dosya alamaz. Gönderince `sent` yayar.
 */
const props = defineProps<{
  pdf: () => Promise<File>
  phone: string | null
  email: string | null
  subject: string
  body: string
  disabled?: boolean
}>()
const emit = defineEmits<{ sent: [] }>()
const { isTouch } = useTouchScreen()

const file = shallowRef<File | null>(null)
const failed = ref(false)
let request = 0

async function prepare(open: boolean): Promise<void> {
  if (!open) return
  const current = ++request
  file.value = null
  failed.value = false
  try {
    const ready = await props.pdf()
    if (current === request) file.value = ready
  } catch {
    if (current === request) failed.value = true
  }
}

const canShare = computed(
  () =>
    isTouch.value &&
    file.value !== null &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file.value] }),
)

async function share(): Promise<void> {
  if (!file.value) return
  try {
    // Yalnız dosya: yazı eklenince iPhone'da WhatsApp dosyayı düşürebiliyor.
    await navigator.share({ files: [file.value] })
  } catch (error) {
    // Vazgeçmek hata değildir; paylaşma ekranı açılamadıysa dosya iner.
    if (!(error instanceof DOMException && error.name === 'AbortError')) download()
    return
  }
  emit('sent')
}

function download(): void {
  if (!file.value) return
  const url = URL.createObjectURL(file.value)
  const link = document.createElement('a')
  link.href = url
  link.download = file.value.name
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function openChat(): void {
  window.open(whatsappUrl(props.phone, props.body), '_blank', 'noopener')
}

function sendWhatsapp(): void {
  download()
  openChat()
  emit('sent')
}

function sendMail(): void {
  download()
  // `mailto:` yeni sekme açmaz; varsayılan e-posta uygulamasına devredilir.
  window.location.href = mailtoUrl(props.email, props.subject, props.body)
  emit('sent')
}
</script>

<template>
  <DropdownMenu @update:open="prepare">
    <DropdownMenuTrigger as-child>
      <Button variant="outline" :disabled="disabled">{{
        $t('records.document.send.button')
      }}</Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" class="w-72">
      <p
        v-if="file === null && !failed"
        class="text-muted-foreground px-2 py-3 text-sm"
        role="status"
      >
        {{ $t('records.document.send.preparing') }}
      </p>
      <template v-else-if="canShare">
        <DropdownMenuItem class="font-semibold" @select="share">{{
          $t('records.document.send.share')
        }}</DropdownMenuItem>
        <DropdownMenuItem @select="download">{{
          $t('records.document.send.download')
        }}</DropdownMenuItem>
        <DropdownMenuItem v-if="phone" @select="openChat">{{
          $t('records.document.send.chat')
        }}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <p class="text-muted-foreground px-2 py-1.5 text-xs">
          {{ $t('records.document.send.shareHint') }}
        </p>
      </template>
      <template v-else>
        <DropdownMenuItem @select="sendWhatsapp">{{
          $t('records.document.send.whatsapp')
        }}</DropdownMenuItem>
        <DropdownMenuItem @select="sendMail">{{
          $t('records.document.send.email')
        }}</DropdownMenuItem>
        <DropdownMenuItem v-if="file" @select="download">{{
          $t('records.document.send.download')
        }}</DropdownMenuItem>
        <DropdownMenuSeparator />
        <p class="text-muted-foreground px-2 py-1.5 text-xs">
          {{ $t(failed ? 'records.document.send.failedHint' : 'records.document.send.hint') }}
        </p>
      </template>
    </DropdownMenuContent>
  </DropdownMenu>
</template>
