import { newId } from '../lib/id';
import {
  AUTO_ADDON_BASES,
  driveAddonName,
  gatherAddonQuantity,
  GATHER_ADDON_NAME,
  isBaseAddonName,
  layerAddonBases,
  layerDrive,
  OPTION_LABELS,
} from './productOptions';
import { DEFAULT_SUPPLY_STATUS } from './supplyStatus';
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
  const addon: LayerAddon = { id: newId(), ...normalized, source: 'manual', supplyStatus: DEFAULT_SUPPLY_STATUS };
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
  // Çalışma şekli değişti (redüktör → motor gibi): eski `drive` kalemi (redüktör) silinir, motor için taze kalem açılır.
  const kindChanged = driveBefore === null || driveBefore.kind !== driveAfter.kind;
  if (existing === undefined || kindChanged) {
    const created: LayerAddon = { id: newId(), name, unit: 'adet', quantity: 1, unitPrice: null, source: 'drive', supplyStatus: DEFAULT_SUPPLY_STATUS };
    return { ...after, addons: [created, ...after.addons.filter((addon) => addon.source !== 'drive')] } as ProductLayer;
  }
  // Yalnız güç değişti: ad otomatikse güncellenir; katalogdan gelmiş ada dokunulmaz, fiyat kalır (Teslim Revize AH).
  if (existing.name === name || !isAutoMotorName(existing.name)) return after;
  return { ...after, addons: after.addons.map((addon) => (addon.id === existing.id ? { ...addon, name } : addon)) } as ProductLayer;
}

/** Motor kaleminin adı kendiliğinden konmuş mu: "Motor" ya da "Motor · Motor Tipi". */
function isAutoMotorName(name: string): boolean {
  if (name === OPTION_LABELS.drive.motor) return true;
  return Object.values(OPTION_LABELS.power).some((power) => name === `${OPTION_LABELS.drive.motor} · ${power}`);
}

/**
 * Ek kalem tabanları (Teslim Revize V3, AH): fon Toplama, Bordür, Saçak, Bulyon, tül Toplama KAPALIDAN AÇIĞA geçince
 * katmanda o adla `source: 'option'` kalem açılır (birim `adet`, miktar 1, birim fiyat boş: elle fiyatlanır, kural 4);
 * AÇIKTAN KAPALIYA geçince o `option` kalem silinir (ad taban ya da "Taban · katalog etiketi"; Zıgıl ve Jumbo Kasa için de silinir ama kendiliğinden açılmaz).
 * Toplama miktarı: fon 1, tül sol/sağ 1, sol + sağ 2; taraf değişince yalnız birim adet ve eski adede eşitse güncellenir. Elle eklenen (`manual`) ve motor (`drive`) kalemlere dokunulmaz.
 *
 * Yalnız geçişe bakar (`syncDriveAddon` deseni): seçenek zaten açıkken yapılan ilgisiz değişiklik (sol/sağ yön,
 * başka seçenek) kalemi ne yeniden açar ne ikinci kez ekler, ustanın sildiği kalem geri gelmez; eski siparişte
 * zaten açık olan seçenek için geriye dönük kalem açılmaz. Aynı adlı `option` kalem varsa ikinci kez eklenmez.
 */
export function syncOptionAddons(before: ProductLayer, after: ProductLayer): ProductLayer {
  const was = new Set(layerAddonBases(before));
  const now = layerAddonBases(after);
  const nowSet = new Set(now);

  let addons = after.addons;
  const removed = [...was].filter((name) => !nowSet.has(name));
  if (removed.length > 0) {
    addons = addons.filter((addon) => !(addon.source === 'option' && removed.some((base) => isBaseAddonName(addon.name, base))));
  }
  for (const name of now) {
    if (was.has(name) || !AUTO_ADDON_BASES.includes(name)) continue;
    if (addons.some((addon) => addon.source === 'option' && isBaseAddonName(addon.name, name))) continue;
    const created: LayerAddon = { id: newId(), name, unit: 'adet', quantity: name === GATHER_ADDON_NAME ? gatherAddonQuantity(after) : 1, unitPrice: null, source: 'option', supplyStatus: DEFAULT_SUPPLY_STATUS };
    addons = [...addons, created];
  }

  // Tülde toplama tarafı değişince (sol/sağ ↔ sol + sağ) miktar yalnız birim adet ve miktar eski adede eşitse güncellenir.
  if (before.type === 'tul' && after.type === 'tul' && was.has(GATHER_ADDON_NAME) && nowSet.has(GATHER_ADDON_NAME)) {
    const oldCount = gatherAddonQuantity(before);
    const newCount = gatherAddonQuantity(after);
    if (oldCount !== newCount) {
      addons = addons.map((addon) =>
        addon.source === 'option' && isBaseAddonName(addon.name, GATHER_ADDON_NAME) && addon.unit === 'adet' && addon.quantity === oldCount
          ? { ...addon, quantity: newCount }
          : addon
      );
    }
  }
  return addons === after.addons ? after : ({ ...after, addons } as ProductLayer);
}
