import type { Fabric, PleatType, ProductVariant } from '@shared/domain/catalog';
import {
  allowanceRowValue,
  catalogRowValue,
  notificationsRowValue,
  pinRowValue,
  priceRowValue,
  variantsRowValue,
} from './settingsSummary';

const fabric = (archivedAt: string | null) => ({ id: 'f', archivedAt }) as Fabric;
const pleat = (archivedAt: string | null) => ({ id: 'p', archivedAt }) as PleatType;
const variant = (patch: Partial<ProductVariant>) => ({ productType: 'plise', unitPrice: null, archivedAt: null, ...patch }) as ProductVariant;

it('katalog satırı canlı kayıtları sayar', () => {
  expect(catalogRowValue([])).toBe('Boş');
  expect(catalogRowValue([fabric('2026-01-01')])).toBe('Boş');
  expect(catalogRowValue([fabric(null), fabric(null), fabric('2026-01-01')])).toBe('2 ürün');
});

it('fiyat ayarları pile ya da pay eksikse Eksik der, sıfır pay girilmiş sayılır', () => {
  expect(priceRowValue([], 20)).toBe('Eksik');
  expect(priceRowValue([pleat('2026-01-01')], 20)).toBe('Eksik');
  expect(priceRowValue([pleat(null)], null)).toBe('Eksik');
  expect(priceRowValue([pleat(null)], 0)).toBeNull();
});

it('bildirim ve PIN özetleri', () => {
  expect(notificationsRowValue(null, null)).toBe('Kapalı');
  expect(notificationsRowValue('off', 'denied')).toBe('Kapalı');
  expect(notificationsRowValue('on', 'denied')).toBe('İzin kapalı');
  expect(notificationsRowValue('on', 'granted')).toBe('Açık');
  expect(pinRowValue('on')).toBe('Açık');
  expect(pinRowValue('off')).toBe('Kapalı');
  expect(pinRowValue('loading')).toBeNull();
});

it('pay ve tür özetleri', () => {
  expect(allowanceRowValue(null)).toBe('Girilmedi');
  expect(allowanceRowValue(0)).toBe('0 cm');
  expect(variantsRowValue([variant({})])).toBeNull();
  expect(variantsRowValue([variant({ unitPrice: 50 }), variant({ productType: 'jaluzi' })])).toBe('2 tür');
});
