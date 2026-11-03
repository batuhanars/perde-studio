import { newId } from '../lib/id';
import { driveAddonName, layerDrive } from './productOptions';
import type { LayerAddon, LayerAddonInput, ProductLayer } from './types';

/**
 * Katmanın ek kalemleri (Teslim Revize L6): saf kurallar, store yalnız bunları çağırır. Ek kalem bilgi + fiyat
 * satırıdır (miktar × birim fiyat); seçenek fiyat üretmez, motor satırı da elle fiyatlanır (kural 4).
 */

/**
 * Form girdisini kalem alanlarına çevirir: ad kırpılır, boş ad kabul edilmez (`null`); miktar ve birim fiyat
 * `null` (boş) ya da sonlu ve negatif olmayan sayı (`0` geçerli bir sayıdır, boş yerine geçmez).
 */
export function normalizeAddonInput(input: LayerAddonInput): LayerAddonInput | null {
  const name = input.name.trim();
  if (name === '') return null;
  const valid = (value: number | null) => value === null || (Number.isFinite(value) && value >= 0);
  if (!valid(input.quantity) || !valid(input.unitPrice)) return null;
  return { name, unit: input.unit, quantity: input.quantity, unitPrice: input.unitPrice };
}

export function withAddonAdded(layer: ProductLayer, input: LayerAddonInput): ProductLayer {
  const normalized = normalizeAddonInput(input);
  if (normalized === null) return layer;
  const addon: LayerAddon = { id: newId(), ...normalized, source: 'manual' };
  return { ...layer, addons: [...layer.addons, addon] } as ProductLayer;
}

/** Kalemi günceller (kaynağı değişmez); bilinmeyen kalem, geçersiz girdi ve değişmeyen değer AYNI katmanı döner. */
export function withAddonUpdated(layer: ProductLayer, addonId: string, input: LayerAddonInput): ProductLayer {
  const normalized = normalizeAddonInput(input);
  const current = layer.addons.find((addon) => addon.id === addonId);
  if (normalized === null || current === undefined) return layer;
  const same =
    current.name === normalized.name &&
    current.unit === normalized.unit &&
    current.quantity === normalized.quantity &&
    current.unitPrice === normalized.unitPrice;
  if (same) return layer;
  return { ...layer, addons: layer.addons.map((addon) => (addon.id === addonId ? { ...addon, ...normalized } : addon)) } as ProductLayer;
}

export function withAddonRemoved(layer: ProductLayer, addonId: string): ProductLayer {
  if (!layer.addons.some((addon) => addon.id === addonId)) return layer;
  return { ...layer, addons: layer.addons.filter((addon) => addon.id !== addonId) } as ProductLayer;
}

/**
 * Motor satırı (L6/3): çalışma şekli `motor` ya da `automation` olunca katmanda TEK `source: 'drive'` kalem
 * (ad "Motor · Şarjlı" / "Otomasyon · Elektrikli", birim `adet`, miktar 1, birim fiyat boş). Güç değişince
 * ad güncellenir, fiyat kalır. Başka çalışma şekline geçince (manuel, redüktör, seçimsiz) `drive` kalemi silinir;
 * elle eklenen kalemlere dokunulmaz. Çalışma şekli (tür ya da güç) değişmediyse kalem olduğu gibi kalır: ustanın
 * sildiği motor satırı, ilgisiz bir seçenek yüzünden geri gelmez.
 */
export function syncDriveAddon(before: ProductLayer, after: ProductLayer): ProductLayer {
  const driveBefore = layerDrive(before);
  const driveAfter = layerDrive(after);
  if (driveAfter === null) return after;
  if (driveBefore !== null && driveBefore.kind === driveAfter.kind && driveBefore.power === driveAfter.power) return after;

  const name = driveAddonName(driveAfter);
  const existing = after.addons.find((addon) => addon.source === 'drive');
  if (name === null) {
    if (existing === undefined) return after;
    return { ...after, addons: after.addons.filter((addon) => addon.source !== 'drive') } as ProductLayer;
  }
  if (existing === undefined) {
    const created: LayerAddon = { id: newId(), name, unit: 'adet', quantity: 1, unitPrice: null, source: 'drive' };
    return { ...after, addons: [created, ...after.addons] } as ProductLayer;
  }
  if (existing.name === name) return after;
  return { ...after, addons: after.addons.map((addon) => (addon.id === existing.id ? { ...addon, name } : addon)) } as ProductLayer;
}
