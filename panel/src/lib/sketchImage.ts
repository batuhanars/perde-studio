/** Yazının görünmesi için en uzun bekleme ve denemeler arası süre (ms). */
const TEXT_TIMEOUT_MS = 5000
const TEXT_POLL_MS = 50

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms))

async function loadSvg(svg: SVGSVGElement, css: string): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement
  const { width, height } = svg.getBoundingClientRect()
  copy.setAttribute('width', String(width))
  copy.setAttribute('height', String(height))
  const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
  style.textContent = css
  copy.prepend(style)
  const image = new Image()
  image.src = `data:image/svg+xml,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`
  await image.decode()
  return image
}

/**
 * Pencere çizimi (SVG) → PNG. Safari, SVG'ye gömülü yazı tipini resim "hazır" olduktan sonra yükler ve o ana kadar yazıyı boş
 * çizer. Ölçüsüz çizim gitmesin diye yazısız kopyayla karşılaştırılır; yazı görünmezse hata verilir.
 */
export async function sketchToPng(
  svg: SVGSVGElement,
  fontCss: string,
  scale: number,
): Promise<string> {
  const { width, height } = svg.getBoundingClientRect()
  const canvas = document.createElement('canvas')
  canvas.width = Math.ceil(width * scale)
  canvas.height = Math.ceil(height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas')
  const draw = (image: HTMLImageElement): string => {
    context.clearRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas.toDataURL('image/png')
  }

  const withoutText = draw(await loadSvg(svg, 'text{display:none}'))
  const image = await loadSvg(svg, fontCss)
  const deadline = performance.now() + TEXT_TIMEOUT_MS
  let previous = draw(image)
  while (performance.now() < deadline) {
    await wait(TEXT_POLL_MS)
    const current = draw(image)
    // Yazı göründü ve son iki çizim aynı: bütün kalınlıklar yüklendi.
    if (current !== withoutText && current === previous) return current
    previous = current
  }
  throw new Error('çizim yazısı yüklenmedi')
}
