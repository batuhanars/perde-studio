import { newId } from '../lib/id';
import type { TemplateType, WidthSegment } from './types';

/**
 * Şablon tanımı — ad, açıklama ve başlangıç parça sayısı **tek yerde**
 * (contract §7d). Süre testinde usta "balkon kapılı üç parça olmalı" derse
 * tek satır değişsin diye buraya toplandı.
 */
export interface TemplateDefinition {
  type: TemplateType;
  name: string;
  description: string;
  /**
   * ÇIKARIMDIR, tasarımın verisi değil — tasarım hiçbir şablonun kaç
   * parçayla doğacağını söylemiyor. Açıklamalardan türetildi ("tek
   * dikdörtgen" → 1, "iki farklı yükseklik" → 2, "iki duvara dönen" → 2).
   * Bu sayılara dayanan başka bir kural yazılmaz, başka bir yere kopyalanmaz.
   */
  initialSegmentCount: number;
}

/**
 * Adlar ve açıklamalar tasarımın kendi verisinden alındı (`Perde Olcu
 * Ekrani.dc.html`, `templates` dizisi), birebir. Anahtarlar (`type`)
 * `src/domain/types.ts`'teki `TemplateType` ile aynı — tasarımın iç
 * anahtarları (`balkon`, `bos`) değil.
 */
export const TEMPLATES: readonly TemplateDefinition[] = [
  { type: 'straight', name: 'Düz Pencere', description: 'Tek dikdörtgen', initialSegmentCount: 1 },
  {
    type: 'balconyDoor',
    name: 'Balkon Kapılı',
    description: 'Yanda tam boy kapı, altta eşik',
    initialSegmentCount: 2,
  },
  {
    type: 'stepped',
    name: 'Kademeli',
    description: 'Üst kenar iki farklı yükseklikte',
    initialSegmentCount: 2,
  },
  {
    type: 'corner',
    name: 'Köşe Pencere',
    description: 'L şeklinde, iki duvara dönen',
    initialSegmentCount: 2,
  },
  { type: 'blank', name: 'Boş / Serbest', description: 'Parçaları kendim gireceğim', initialSegmentCount: 0 },
];

/** Şablon tanımını getirir. Bilinmeyen bir `TemplateType` çağrılırsa (olmamalı) hata fırlatır. */
export function getTemplateDefinition(type: TemplateType): TemplateDefinition {
  const definition = TEMPLATES.find((t) => t.type === type);
  if (definition === undefined) {
    throw new Error(`Bilinmeyen şablon tipi: ${type}`);
  }
  return definition;
}

/**
 * Şablondan yeni bir pencerenin başlangıç genişlik parçalarını üretir.
 *
 * Parçalar **`width: null` doğar** (F0-6) — ekranda `?` görünür, kullanıcı
 * `?` giremez. `blank` şablonu parçasız doğar (`initialSegmentCount: 0`);
 * parçaları kullanıcı G5'te kendisi ekler.
 */
export function createSegmentsForTemplate(type: TemplateType): WidthSegment[] {
  const definition = getTemplateDefinition(type);
  return Array.from({ length: definition.initialSegmentCount }, (_, index) => ({
    id: newId(),
    sortIndex: index,
    name: null,
    width: null,
  }));
}
