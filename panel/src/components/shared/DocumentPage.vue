<script setup lang="ts">
import { PAGE_MARGIN } from '@shared/documents/renderDocumentHtml'
import { renderDocumentPdf } from '@/lib/documentPdf'

/**
 * Belge önizlemesi: A4 kâğıt (Teslim Revize BH3). Dört belge sayfası (teklif, imalat föyü, sözleşme, sipariş föyü) bunu kullanır.
 * Sayfa 595 px genişlikte, en az 842 px yüksekliktedir; içerik kenardan `PAGE_MARGIN` (shared, belgenin `@page` boşluğuyla
 * aynı değer) kadar içeridedir. Uzun belge tek uzun kâğıt olarak uzar (sayfalara bölünmez, kesilmez).
 *
 * Kenar boşluğu çerçeveye `@media screen` içinde eklenir: yazdırmada geçersizdir, kâğıt boşluğunu yalnız belgenin
 * `@page { margin }` kuralı verir, böylece basılı çıktıda boşluk iki kat olmaz.
 */
const props = defineProps<{
  html: string
  title: string
  /** Yalnız kâğıt: çerçeve ve boşluk yok (sade görünüm kendi sığdırır). */
  bare?: boolean
}>()

const DOCUMENT_WIDTH_PX = 595
const A4_HEIGHT_PX = 842

const PREVIEW_STYLE = `<style>@media screen{body{padding:${PAGE_MARGIN};min-height:${A4_HEIGHT_PX}px}}</style>`

/**
 * Belgede script çalışmaz; bunu sandbox değil bu kural sağlar. Sandbox'ta `allow-scripts` olmayınca Safari iframe içindeki
 * `load` olaylarını hiç vermez: PDF 60 sn sonra hata verir, pencere çizimi PDF'e girmez.
 */
const NO_SCRIPT = `<meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; form-action 'none'">`

const srcdoc = computed(() =>
  props.html.replace('<head>', `<head>${NO_SCRIPT}`).replace('</head>', `${PREVIEW_STYLE}</head>`),
)

const frame = ref<HTMLIFrameElement | null>(null)
const frameHeight = ref(A4_HEIGHT_PX)

function fitHeight() {
  const el = frame.value
  const root = el?.contentDocument?.documentElement
  if (!el || !root) return
  // Önce daraltıp içeriğin gerçek yüksekliğini ölçeriz.
  el.style.height = '0px'
  frameHeight.value = Math.max(root.scrollHeight, A4_HEIGHT_PX)
  el.style.height = `${frameHeight.value}px`
}

async function onFrameLoad() {
  fitHeight()
  // Yazı tipi gelince satırlar değişebilir; yükseklik yeniden ölçülür.
  await frame.value?.contentDocument?.fonts.ready
  fitHeight()
}

/** Yazdırma penceresini açar (PDF olarak kaydet de buradan); `fileName` Chrome'un önerdiği ad (uzantısız ya da `.pdf`). */
async function print(fileName: string): Promise<void> {
  const win = frame.value?.contentWindow
  const inner = frame.value?.contentDocument
  if (!win || !inner) return
  await inner.fonts.ready
  const suggestedName = fileName.replace(/\.pdf$/i, '')
  const previousTitle = document.title
  inner.title = suggestedName
  document.title = suggestedName
  try {
    win.print()
  } finally {
    document.title = previousTitle
  }
}

/** Aynı kâğıdın PDF dosyası ("Gönder"). Belge henüz yüklenmediyse hata verir. */
async function toPdf(fileName: string): Promise<File> {
  const inner = frame.value?.contentDocument
  if (!inner?.body.childElementCount) throw new Error('belge yüklenmedi')
  const paper = {
    width: DOCUMENT_WIDTH_PX,
    height: A4_HEIGHT_PX,
    marginY: parseFloat(PAGE_MARGIN),
  }
  return renderDocumentPdf(inner, paper, fileName)
}

defineExpose({ print, toPdf })
</script>

<template>
  <div :class="!bare && 'bg-muted/50 overflow-x-auto rounded-lg border p-4'">
    <iframe
      ref="frame"
      :srcdoc="srcdoc"
      sandbox="allow-same-origin allow-modals allow-scripts"
      :title="title"
      scrolling="no"
      class="mx-auto block border-0 bg-white shadow-sm"
      :style="{ width: `${DOCUMENT_WIDTH_PX}px`, height: `${frameHeight}px` }"
      @load="onFrameLoad"
    />
  </div>
</template>
