import { defaultShopSettings } from '../domain/catalog';
import { applyShopInfo } from '../domain/shopInfo';
import { buildPushPayloadFromRows } from './pushPayload';
import { settingsWriteEntries } from './settingsWrite';

function payloadOf(entries: ReturnType<typeof settingsWriteEntries>) {
  const built = buildPushPayloadFromRows(entries);
  if (!built.ok) throw new Error(built.detail);
  return built.payload;
}

const current = {
  ...defaultShopSettings(),
  shopName: 'Eski Ad',
  shopPhone: '0532',
  minPliseM2: 1.5,
  deliveryReminderDays: 2,
};

describe('settingsWriteEntries', () => {
  it('yeni satır tek company_settings girdisi üretir, tablo satırı yok', () => {
    const payload = payloadOf(settingsWriteEntries(current));
    expect(payload.tables).toEqual({});
    expect(payload.company_settings).toMatchObject({ name: 'Eski Ad', phone: '0532', min_plise_m2: 1.5, delivery_reminder_days: 2 });
  });

  it('firma kartı düzenlemesi yalnız değişen sütunları yazar, diğer ayarlar yükte yok', () => {
    const next = applyShopInfo(current, { name: 'Yeni Ad', address: 'Cd. 5', phone: '0532' });
    if (next === null) throw new Error('kurulum');
    const payload = payloadOf(settingsWriteEntries(next, current));
    expect(payload.company_settings).toEqual({ name: 'Yeni Ad', address: 'Cd. 5' });
    expect(payload.company_settings).not.toHaveProperty('min_plise_m2');
    expect(payload.company_settings).not.toHaveProperty('delivery_reminder_days');
  });

  it('bildirim günü yalnız delivery_reminder_days yazar; boşaltma null yazar', () => {
    const payload = payloadOf(settingsWriteEntries({ ...current, deliveryReminderDays: null }, current));
    expect(payload.company_settings).toEqual({ delivery_reminder_days: null });
  });

  it('değişiklik yoksa company_settings yok', () => {
    expect(payloadOf(settingsWriteEntries(current, current)).company_settings).toBeUndefined();
  });
});
