import type { ProductType } from '@shared/domain/productTypes'

/**
 * Ürün tipi rozetinin Tailwind sınıfları (Web D7c; tablet `theme/typeBadge.ts` ile aynı eşleme): stor ailesi stor rengini,
 * tasarımda rozeti olmayan tipler (jaluzi, güneşlik, rustik, duvar kağıdı) nötr çifti paylaşır. Sınıf adları tam metin
 * (Tailwind kaynakta gördüğünü üretir).
 */
const STOR = 'bg-stor-bg text-stor-fg'
const NEUTRAL = 'bg-surface-alt text-text-secondary'

export const TYPE_BADGE: Record<ProductType, string> = {
  tul: 'bg-tul-bg text-tul-fg',
  fon: 'bg-fon-bg text-fon-fg',
  guneslik: NEUTRAL,
  rustik: NEUTRAL,
  stor: STOR,
  dikey_stor: STOR,
  zebra: STOR,
  tul_stor: STOR,
  katlama: STOR,
  jaluzi: NEUTRAL,
  plise: 'bg-plise-bg text-plise-fg',
  duvar_kagidi: NEUTRAL,
}
