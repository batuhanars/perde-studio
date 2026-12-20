/**
 * Perde hızlı menüsünün adım geçişleri (Teslim J7, D7g), saf: tablet ve panel yalnız bunu çağırır.
 * Noktada birden çok perde olsa da menü en üstteki perdeyle doğrudan açılır (liste adımı yok);
 * diğerleri `otherLayerIds` ile başlık altında çip olarak sunulur. `menu` üç düğme (Ölçü Gir,
 * Fiyat Gir, Seçenekler); `size`, `pricing` ve `options` menüden açılır.
 */
export type QuickStep =
  | { kind: 'menu'; layerId: string }
  | { kind: 'size'; layerId: string }
  | { kind: 'pricing'; layerId: string }
  | { kind: 'options'; layerId: string };

/** Açılış adımı: noktadaki en üstteki perdenin menüsü; perde yoksa `null`. */
export function initialQuickStep(layerIds: readonly string[]): QuickStep | null {
  return layerIds.length === 0 ? null : { kind: 'menu', layerId: layerIds[0] };
}

/** Geri oku: `size`, `pricing` ve `options` menüye döner; menüde geri yok (`null`: ok çizilmez, çıkış kapat ×). */
export function backQuickStep(step: QuickStep): QuickStep | null {
  return step.kind === 'menu' ? null : { kind: 'menu', layerId: step.layerId };
}

/** Noktadaki, açık olmayan perdeler (sıra korunur); "Diğer perde:" çipleri. */
export function otherLayerIds(layerIds: readonly string[], activeLayerId: string): string[] {
  return layerIds.filter((id) => id !== activeLayerId);
}

/** Ölçü ekseni sırası: Genişlik, sonra Yükseklik; rustikte yalnız Uzunluk (tek eksen). */
export function sizeAxes(hasHeight: boolean): ('width' | 'height')[] {
  return hasHeight ? ['width', 'height'] : ['width'];
}

/** Tamam sonrası sıradaki eksen; sonuncudan sonra `null` (menüye dön). */
export function nextSizeAxis(current: 'width' | 'height', hasHeight: boolean): 'width' | 'height' | null {
  const axes = sizeAxes(hasHeight);
  const index = axes.indexOf(current);
  return index === -1 || index + 1 >= axes.length ? null : axes[index + 1];
}
