import { newId } from '../lib/id';
import type { Mark, MarkType } from './types';

/**
 * İşaret tanımı — değer, kullanıcıya görünen etiket ve çizim karşılığının
 * açıklaması **tek yerde** (contract §7j).
 *
 * Sıra ve etiketler tasarımın kendi verisinden (`Perde Olcu Ekrani.dc.html`
 * satır 729 ve `markLegend`, satır 884-888), birebir. `description` da
 * tasarımın kendi açıklaması — uydurulmadı.
 */
export interface MarkDefinition {
  type: MarkType;
  label: string;
  description: string;
}

export const MARKS: readonly MarkDefinition[] = [
  { type: 'curve', label: 'Kavis', description: 'Perde etek çizgisi kavisli çizilir' },
  { type: 'notch', label: 'Çentik', description: 'Alt kenarda basamak çıkıntısı' },
  { type: 'radiatorGap', label: 'Kalorifer Payı', description: 'Alt kenarda pay kutusu' },
  { type: 'sill', label: 'Eşik', description: 'Alt kenarda ince taralı şerit' },
];

/** İşaretin kullanıcıya görünen adı. */
export function markLabel(type: MarkType): string {
  return MARKS.find((definition) => definition.type === type)?.label ?? type;
}

/** Bu işaret pencerede seçili mi? */
export function hasMark(marks: readonly Mark[], type: MarkType): boolean {
  return marks.some((mark) => mark.type === type);
}

/**
 * İşareti açar/kapatır (F0-11 — tasarımın çipleri aç/kapa davranıyor).
 *
 * Sözleşme: bir tip listede **en fazla bir kez** bulunur. Tasarımın veri
 * modeli (`s.chips`) tip → boolean haritası; liste hâline çevrilirken bu
 * tekillik korunuyor. Aynı tipten iki işaret fiziksel olarak mümkün olabilir
 * (iki çentikli pencere) ama ne isterler ne tasarım bunu istiyor —
 * gerekiyorsa PM açar, burada varsayılmaz.
 */
export function toggleMark(marks: readonly Mark[], type: MarkType): Mark[] {
  if (hasMark(marks, type)) return marks.filter((mark) => mark.type !== type);
  return [...marks, { id: newId(), type }];
}
