// contracts/landing/*.md -> app/generated/legal.json (HTML). Metin degistirilmez; yalniz {{...}} doldurulur.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { marked } from 'marked'
import { site } from '../site.config.mjs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const src = join(root, '..', 'contracts', 'landing')
const values = { TARIH: site.tarih, TARIH_GIZLILIK: site.tarihGizlilik, TARIH_KVKK: site.tarihKvkk, IL_ILCE: site.ilIlce, IL: site.il, ILETISIM: site.iletisim }

const files = {
  gizlilik: 'gizlilik-politikasi.md',
  kvkk: 'kvkk-aydinlatma.md',
  kullanim: 'kullanim-kosullari.md',
}

const out = {}
for (const [key, file] of Object.entries(files)) {
  let md = readFileSync(join(src, file), 'utf8').replace(/\r\n/g, '\n')
  md = md.replace(/\{\{([A-Z_]+)\}\}/g, (_, k) => {
    if (!(k in values)) throw new Error(`Bilinmeyen yer tutucu {{${k}}} (${file})`)
    return values[k]
  })
  // Basliktaki h1 sayfada ayri basilir; govdeden ayir.
  const m = md.match(/^# (.+)\n/)
  if (!m) throw new Error(`H1 yok: ${file}`)
  out[key] = { title: m[1], html: marked.parse(md.slice(m[0].length), { gfm: true }) }
}

const dir = join(root, 'app', 'generated')
mkdirSync(dir, { recursive: true })
writeFileSync(join(dir, 'legal.json'), JSON.stringify(out, null, 2) + '\n')
console.log('legal.json yazildi:', Object.keys(out).join(', '))
