/**
 * Perde hızlı menüsünün adım geçişleri (Teslim J7), saf: ekran yalnız bunu çağırır.
 * `list` ("Hangi perde?") yalnız birden çok perde isabet edince vardır; `menu` iki düğme
 * (Ölçü Gir, Fiyat Gir); `size` ve `pricing` menüden açılır.
 */
export type QuickStep =
  | { kind: 'list' }
  | { kind: 'menu'; layerId: string }
  | { kind: 'size'; layerId: string }
  | { kind: 'pricing'; layerId: string }
  | { kind: 'options'; layerId: string };

/** Açılış adımı: tek isabette doğrudan menü, birden çokta önce liste. */
export function initialQuickStep(layerIds: readonly string[]): QuickStep | null {
  if (layerIds.length === 0) return null;
  return layerIds.length === 1 ? { kind: 'menu', layerId: layerIds[0] } : { kind: 'list' };
}

/**
 * Geri oku: `size`, `pricing` ve `options` menüye, listeli açılışta `menu` listeye döner. Liste yokken
 * menüde ve listenin kendisinde geri yok (`null`: ok çizilmez, çıkış kapat ×).
 */
export function backQuickStep(step: QuickStep, layerIds: readonly string[]): QuickStep | null {
  if (step.kind === 'size' || step.kind === 'pricing' || step.kind === 'options') return { kind: 'menu', layerId: step.layerId };
  if (step.kind === 'menu' && layerIds.length > 1) return { kind: 'list' };
  return null;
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
