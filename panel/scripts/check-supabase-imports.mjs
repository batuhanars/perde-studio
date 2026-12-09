// supabase-js yalnız src/lib/api.ts ve src/lib/supabase.ts içinde import edilir
// (tabletteki supabaseImportGuard testinin karşılığı). İhlalde çıkış kodu 1.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)))
const SRC = process.argv[2] ? resolve(process.argv[2]) : join(ROOT, 'src')
// `shared/` (Web S1) hiçbir paket import etmez; supabase-js de burada yasak.
const SHARED = process.argv[2] ? null : resolve(ROOT, '..', 'shared')
const ALLOWED = new Set(['src/lib/api.ts', 'src/lib/supabase.ts'])
const IMPORT_PATTERN = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)['"]@supabase\//

function listSourceFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) return listSourceFiles(full)
    return /\.(ts|tsx|js|jsx|vue)$/.test(entry.name) ? [full] : []
  })
}

const files = [...listSourceFiles(SRC), ...(SHARED ? listSourceFiles(SHARED) : [])]
const offenders = files.filter((file) => {
  const rel = relative(ROOT, file).split(sep).join('/')
  return !ALLOWED.has(rel) && IMPORT_PATTERN.test(readFileSync(file, 'utf8'))
})
const allowedHits = files.filter((file) => {
  const rel = relative(ROOT, file).split(sep).join('/')
  return ALLOWED.has(rel) && IMPORT_PATTERN.test(readFileSync(file, 'utf8'))
})

if (allowedHits.length === 0 && !process.argv[2]) {
  console.error('Denetim kendini doğrulayamadı: izinli dosyalarda import bulunamadı.')
  process.exit(1)
}
if (offenders.length > 0) {
  console.error('@supabase/* yalnız api.ts ve supabase.ts içinde import edilebilir. İhlal:')
  offenders.forEach((file) => console.error(`  ${relative(ROOT, file)}`))
  process.exit(1)
}
console.log(`supabase-js import denetimi temiz (${files.length} dosya tarandı).`)
