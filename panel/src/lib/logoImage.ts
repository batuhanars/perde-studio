import { fitLogoToLimit, logoResizeTarget } from '@shared/lib/logoSize'
import { logoTrimBounds } from '@shared/lib/logoTrim'

/** Panelin kabul ettiği logo dosya türleri (dosya seçici süzgeci). */
export const LOGO_ACCEPT = 'image/png,image/jpeg,image/webp'

function canvasOf(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (context === null) throw new Error('canvas')
  return context
}

function scaledPng(source: HTMLCanvasElement, maxEdge: number): string {
  const scale = Math.min(1, maxEdge / Math.max(source.width, source.height))
  const width = Math.max(1, Math.round(source.width * scale))
  const height = Math.max(1, Math.round(source.height * scale))
  const canvas = canvasOf(width, height)
  const context = contextOf(canvas)
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, width, height)
  return canvas.toDataURL('image/png')
}

function fitCanvas(canvas: HTMLCanvasElement): Promise<string> {
  return fitLogoToLimit(canvas.toDataURL('image/png'), async (edge) => scaledPng(canvas, edge))
}

/**
 * Logo hattı (tabletin `logoPicker` ile aynı kurallar): dosyayı çöz, uzun kenarı 600 px'e indir (büyütme yok),
 * boş kenarları kırp (kırpılamazsa olduğu gibi), bulut sınırına sığana kadar küçült, PNG data URI döndür. Çözülemeyen dosyada fırlatır.
 */
export async function logoFileToDataUri(file: Blob): Promise<string> {
  const bitmap = await createImageBitmap(file)
  try {
    const target = logoResizeTarget(bitmap.width, bitmap.height)
    const scale =
      target === null
        ? 1
        : 'width' in target
          ? target.width / bitmap.width
          : target.height / bitmap.height
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = canvasOf(width, height)
    const context = contextOf(canvas)
    context.drawImage(bitmap, 0, 0, width, height)

    let bounds = null
    try {
      const pixels = context.getImageData(0, 0, width, height).data
      bounds = logoTrimBounds(
        new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.length),
        width,
        height,
      )
    } catch {
      bounds = null // kırpma yardımcıdır, başarısızsa kırpılmamış logo kullanılır
    }
    if (bounds === null) return await fitCanvas(canvas)

    const cropped = canvasOf(bounds.width, bounds.height)
    contextOf(cropped).drawImage(
      canvas,
      bounds.originX,
      bounds.originY,
      bounds.width,
      bounds.height,
      0,
      0,
      bounds.width,
      bounds.height,
    )
    return await fitCanvas(cropped)
  } finally {
    bitmap.close()
  }
}
