import { segmentLabel } from './measurement';
import { productLayerLabels } from './product';
import type { NoteTarget, Window } from './types';

/**
 * Not hedefinin kullanıcıya görünen etiketi ve mevcut notu (§3h). Not penceresi
 * başlığı `"<etiket> · Not"`: pencere için panel başlığının metni ("Pencere N"),
 * parça için "Duvar"/"Cam", ürün için panel etiketi ("Sol Fon", "Stor 2").
 *
 * Hedef artık yoksa (parça/ürün silindi) `null` döner — çağıran not penceresini
 * kapatır; notlu parça silinince notu da gider, başka hedefte işaret kalmaz.
 */
export function noteTargetInfo(win: Window, target: NoteTarget): { label: string; note: string | null } | null {
  if (target.kind === 'window') return { label: `Pencere ${win.sortIndex + 1}`, note: win.note };

  if (target.kind === 'segment') {
    const segment = win.widthSegments.find((candidate) => candidate.id === target.segmentId);
    return segment === undefined ? null : { label: segmentLabel(segment), note: segment.note };
  }

  const index = win.productLayers.findIndex((candidate) => candidate.id === target.layerId);
  if (index === -1) return null;
  return { label: productLayerLabels(win.productLayers)[index], note: win.productLayers[index].note };
}

/** ⋮ menüsündeki not maddesinin metni: not yoksa "Not Ekle", varsa "Notu Düzenle". */
export function noteMenuLabel(note: string | null): string {
  return note === null ? 'Not Ekle' : 'Notu Düzenle';
}
