import type { ProductType } from '@shared/domain/productTypes';

/**
 * Tip rozetinin NativeWind sınıfları (tasarımın kendi rozet setleri, `BULGULAR.md`);
 * panel satırı (`ProductRow`) ve Sipariş Özeti (`RoomGroupCard`) buradan okur.
 *
 * Yeni renk açılmaz (Teslim Revize L2): stor ailesi (stor, dikey stor, zebra, tül stor, katlama)
 * stor rengini, tasarımda rozeti olmayan tipler (jaluzi, güneşlik, rustik, duvar kağıdı)
 * nötr çifti paylaşır. Sınıf adları tam metin: NativeWind derleme anında kaynakta
 * gördüğü sınıfları üretir, `bg-${type}-bg` gibi birleştirilmiş adlar boş çıkar.
 */
const STOR = { bg: 'bg-stor-bg', fg: 'text-stor-fg' } as const;
const NEUTRAL = { bg: 'bg-surface-alt', fg: 'text-text-secondary' } as const;

export const TYPE_BADGE: Record<ProductType, { bg: string; fg: string }> = {
  tul: { bg: 'bg-tul-bg', fg: 'text-tul-fg' },
  fon: { bg: 'bg-fon-bg', fg: 'text-fon-fg' },
  guneslik: NEUTRAL,
  rustik: NEUTRAL,
  stor: STOR,
  dikey_stor: STOR,
  zebra: STOR,
  tul_stor: STOR,
  katlama: STOR,
  jaluzi: NEUTRAL,
  plise: { bg: 'bg-plise-bg', fg: 'text-plise-fg' },
  duvar_kagidi: NEUTRAL,
};
