import { buildImagePdf, type PdfPageImage } from '@shared/documents/imagePdf'
import { planPages, type KeepRange } from '@shared/documents/pdfPages'
import { sketchToPng } from './sketchImage'
import semi600 from '@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2?url'
import semi600Ext from '@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-ext-600-normal.woff2?url'
import semi700 from '@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-700-normal.woff2?url'
import semi700Ext from '@fontsource/barlow-semi-condensed/files/barlow-semi-condensed-latin-ext-700-normal.woff2?url'
import text600 from '@fontsource/barlow/files/barlow-latin-600-normal.woff2?url'
import text600Ext from '@fontsource/barlow/files/barlow-latin-ext-600-normal.woff2?url'
import text700 from '@fontsource/barlow/files/barlow-latin-700-normal.woff2?url'
import text700Ext from '@fontsource/barlow/files/barlow-latin-ext-700-normal.woff2?url'

/** Kâğıt, belge önizlemesiyle aynı ölçüde (CSS px). */
export interface PaperSize {
  width: number
  height: number
  marginY: number
}

/** 3 kat = yaklaşık 216 dpi: küçük yazı yakınlaştırınca da okunur. */
const SCALE = 3
const JPEG_QUALITY = 0.9
/** Sabit alt yazının (`position: fixed`) her sayfada kapladığı pay. */
const FOOTER_PX = 14

const LATIN = 'U+0000-00FF,U+2000-206F,U+20AC,U+2122'
const LATIN_EXT = 'U+0100-02BA'
const SKETCH_FONTS = [
  ['Barlow Semi Condensed', 600, semi600, LATIN],
  ['Barlow Semi Condensed', 600, semi600Ext, LATIN_EXT],
  ['Barlow Semi Condensed', 700, semi700, LATIN],
  ['Barlow Semi Condensed', 700, semi700Ext, LATIN_EXT],
  ['Barlow', 600, text600, LATIN],
  ['Barlow', 600, text600Ext, LATIN_EXT],
  ['Barlow', 700, text700, LATIN],
  ['Barlow', 700, text700Ext, LATIN_EXT],
] as const

async function dataUrl(url: string): Promise<string> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`font ${response.status}`)
  const blob = await response.blob()
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(blob)
  })
}

let sketchFontCss: Promise<string> | null = null
/** Çizim (SVG) görüntüye çevrilirken sayfanın yazı tipini göremez; kendi içine gömülür. */
function loadSketchFontCss(): Promise<string> {
  sketchFontCss ??= Promise.all(
    SKETCH_FONTS.map(
      async ([family, weight, url, range]) =>
        `@font-face{font-family:'${family}';font-weight:${weight};src:url(${await dataUrl(url)}) format('woff2');unicode-range:${range}}`,
    ),
  )
    .then((faces) => faces.join(''))
    .catch((error: unknown) => {
      sketchFontCss = null
      throw error
    })
  return sketchFontCss
}

const isFixed = (el: Element, view: Window): boolean =>
  view.getComputedStyle(el).position === 'fixed'

/** Yazı içeren çizimler; asıl belgede ve kopyada aynı sırada. */
const textSketches = (body: HTMLElement): SVGSVGElement[] =>
  [...body.querySelectorAll('svg')].filter((svg) => svg.querySelector('text'))

/** Kopyayı hazırlar: büyük harfler Türkçe ("i" → "İ"), çizimler hazır resimle değişir, sabit alt yazı gizli. */
function prepareClone(clone: Document, sketches: readonly string[], hideFixed: boolean): void {
  const view = clone.defaultView
  if (!view) return
  for (const el of clone.body.querySelectorAll<HTMLElement>('*')) {
    if (el instanceof SVGElement || el.namespaceURI !== 'http://www.w3.org/1999/xhtml') continue
    if (hideFixed && isFixed(el, view)) el.style.visibility = 'hidden'
    if (view.getComputedStyle(el).textTransform !== 'uppercase') continue
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE)
        node.textContent = (node.textContent ?? '').toLocaleUpperCase('tr')
    }
  }
  textSketches(clone.body).forEach((svg, index) => {
    const png = sketches[index]
    if (!png) return
    const { width, height } = svg.getBoundingClientRect()
    const image = clone.createElement('img')
    image.src = png
    image.style.cssText = `display:${view.getComputedStyle(svg).display};width:${width}px;height:${height}px`
    svg.replaceWith(image)
  })
}

/** Belgenin kendi sayfa kuralları (`break-*`), bölünmemesi gereken satırlar ve son içeriğin altı (`end`). */
function readBreaks(
  body: HTMLElement,
  view: Window,
): { keep: KeepRange[]; breaks: number[]; end: number } {
  const origin = body.getBoundingClientRect().top
  const keep: KeepRange[] = []
  const breaks: number[] = []
  let end = 0
  for (const el of body.querySelectorAll('*')) {
    if (el.parentElement?.closest('svg')) continue
    const style = view.getComputedStyle(el)
    if (style.position === 'fixed') continue
    const rect = el.getBoundingClientRect()
    if (rect.height === 0) continue
    const top = rect.top - origin
    const bottom = rect.bottom - origin
    end = Math.max(end, bottom)
    if (style.breakBefore === 'page') breaks.push(top)
    const hasText = [...el.childNodes].some(
      (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim(),
    )
    if (style.breakInside === 'avoid' || hasText || el.childElementCount === 0 || el.matches('svg'))
      keep.push({ top, bottom })
    const next = el.nextElementSibling
    if (style.breakAfter === 'avoid' && next)
      keep.push({ top, bottom: next.getBoundingClientRect().top - origin + 1 })
  }
  return { keep, breaks, end }
}

async function toJpeg(canvas: HTMLCanvasElement): Promise<PdfPageImage> {
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  if (!blob) throw new Error('canvas')
  return {
    jpeg: new Uint8Array(await blob.arrayBuffer()),
    width: canvas.width,
    height: canvas.height,
  }
}

/**
 * Önizlemedeki belgeden PDF dosyası. Tamamı cihazda: belge hiçbir sunucuya gitmez. Sayfalar görüntüdür (yazı seçilemez);
 * yazı seçilen çıktı için Yazdır durur. Sayfa sayfa çizilir: iPhone tek büyük tuvali kabul etmez.
 */
export async function renderDocumentPdf(
  source: Document,
  paper: PaperSize,
  fileName: string,
): Promise<File> {
  const view = source.defaultView
  if (!view) throw new Error('belge yok')
  const [{ default: html2canvas }, fontCss] = await Promise.all([
    import('html2canvas-pro'),
    loadSketchFontCss(),
    source.fonts.ready,
  ])
  const { body } = source
  const sketches = await Promise.all(
    textSketches(body).map((svg) => sketchToPng(svg, fontCss, SCALE)),
  )
  const capture = (element: HTMLElement, hideFixed: boolean, slice = {}) =>
    html2canvas(element, {
      scale: SCALE,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: paper.width,
      onclone: (clone: Document) => prepareClone(clone, sketches, hideFixed),
      ...slice,
    })

  const footer = [...body.querySelectorAll<HTMLElement>('*')].find((el) => isFixed(el, view))
  const footerCanvas = footer ? await capture(footer, false) : null

  // Kâğıdın alt boşluğu ve en az bir sayfa boyu içerik sayılmaz: son içeriğin altına kadar.
  const { keep, breaks, end: contentEnd } = readBreaks(body, view)
  const pages = planPages({
    start: paper.marginY,
    end: Math.max(paper.marginY + 1, contentEnd),
    pageHeight: paper.height - 2 * paper.marginY - (footer ? FOOTER_PX : 0),
    keep,
    breaks,
  })

  const images: PdfPageImage[] = []
  for (const { start, end } of pages) {
    const slice = await capture(body, true, {
      x: 0,
      y: start,
      width: paper.width,
      height: Math.ceil(end - start),
    })
    const sheet = document.createElement('canvas')
    sheet.width = paper.width * SCALE
    sheet.height = paper.height * SCALE
    const context = sheet.getContext('2d')
    if (!context) throw new Error('canvas')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, sheet.width, sheet.height)
    context.drawImage(slice, 0, paper.marginY * SCALE)
    if (footerCanvas) {
      const left = (sheet.width - footerCanvas.width) / 2
      context.drawImage(
        footerCanvas,
        left,
        sheet.height - paper.marginY * SCALE - footerCanvas.height,
      )
    }
    images.push(await toJpeg(sheet))
    slice.width = 0
    sheet.width = 0
  }
  return new File([buildImagePdf(images) as BlobPart], fileName, { type: 'application/pdf' })
}
