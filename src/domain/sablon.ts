import { yeniId } from '../lib/id';
import type { GenislikParcasi, SablonTipi } from './types';

/**
 * Şablon tanımı — ad, açıklama ve başlangıç parça sayısı **tek yerde**
 * (contract §7d). Süre testinde usta "balkon kapılı üç parça olmalı" derse
 * tek satır değişsin diye buraya toplandı.
 */
export interface SablonTanimi {
  tip: SablonTipi;
  ad: string;
  aciklama: string;
  /**
   * ÇIKARIMDIR, tasarımın verisi değil — tasarım hiçbir şablonun kaç
   * parçayla doğacağını söylemiyor. Açıklamalardan türetildi ("tek
   * dikdörtgen" → 1, "iki farklı yükseklik" → 2, "iki duvara dönen" → 2).
   * Bu sayılara dayanan başka bir kural yazılmaz, başka bir yere kopyalanmaz.
   */
  baslangicParcaSayisi: number;
}

/**
 * Adlar ve açıklamalar tasarımın kendi verisinden alındı (`Perde Olcu
 * Ekrani.dc.html`, `templates` dizisi), birebir. Anahtarlar (`tip`)
 * `src/domain/types.ts`'teki `SablonTipi` ile aynı — tasarımın iç anahtarları
 * (`balkon`, `bos`) değil.
 */
export const SABLONLAR: readonly SablonTanimi[] = [
  { tip: 'duz', ad: 'Düz Pencere', aciklama: 'Tek dikdörtgen', baslangicParcaSayisi: 1 },
  {
    tip: 'balkon_kapili',
    ad: 'Balkon Kapılı',
    aciklama: 'Yanda tam boy kapı, altta eşik',
    baslangicParcaSayisi: 2,
  },
  {
    tip: 'kademeli',
    ad: 'Kademeli',
    aciklama: 'Üst kenar iki farklı yükseklikte',
    baslangicParcaSayisi: 2,
  },
  {
    tip: 'kose',
    ad: 'Köşe Pencere',
    aciklama: 'L şeklinde, iki duvara dönen',
    baslangicParcaSayisi: 2,
  },
  { tip: 'serbest', ad: 'Boş / Serbest', aciklama: 'Parçaları kendim gireceğim', baslangicParcaSayisi: 0 },
];

/** Şablon tanımını getirir. Bilinmeyen bir `SablonTipi` çağrılırsa (olmamalı) hata fırlatır. */
export function sablonTanimiGetir(tip: SablonTipi): SablonTanimi {
  const tanim = SABLONLAR.find((s) => s.tip === tip);
  if (tanim === undefined) {
    throw new Error(`Bilinmeyen şablon tipi: ${tip}`);
  }
  return tanim;
}

/**
 * Şablondan yeni bir pencerenin başlangıç genişlik parçalarını üretir.
 *
 * Parçalar **`genislik: null` doğar** (F0-6) — ekranda `?` görünür, kullanıcı
 * `?` giremez. `serbest` şablonu parçasız doğar (`baslangicParcaSayisi: 0`);
 * parçaları kullanıcı G5'te kendisi ekler.
 */
export function sablondanParcalarOlustur(tip: SablonTipi): GenislikParcasi[] {
  const tanim = sablonTanimiGetir(tip);
  return Array.from({ length: tanim.baslangicParcaSayisi }, (_, index) => ({
    id: yeniId(),
    sira: index,
    ad: null,
    genislik: null,
  }));
}
