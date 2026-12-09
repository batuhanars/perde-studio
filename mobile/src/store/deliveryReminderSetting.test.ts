import { isValidReminderDays } from '@shared/domain/deliveryReminders';
import { parseNum } from '@shared/domain/measurement';
import { useCatalogStore } from './catalogStore';

// Teslim Revize AK: gün ayarı girdisi (tuş takımı metni parseNum ile sayıya çevrilir, store tam sayı ve >= 0 ister).

const cat = () => useCatalogStore.getState();

beforeEach(() => {
  cat().setDeliveryReminderDays(null);
});

describe('gün ayarı girdisi', () => {
  it.each([
    ['3', 3, true],
    ['', null, false],
    ['0', 0, true],
    ['2,5', 2.5, false],
    ['-1', null, false], // parseNum eksiyi reddeder: boş sayılmaz, metin dolu olduğu için geçersiz girdi
  ])('"%s" → %s, geçerli: %s', (text, parsed, valid) => {
    const value = parseNum(text);
    expect(value).toBe(parsed);
    expect(isValidReminderDays(value)).toBe(valid);
  });

  it('başta boş (null)', () => {
    expect(cat().settings.deliveryReminderDays).toBeNull();
  });

  it('tam sayı ve sıfır kaydedilir; boş (Sil) null yapar, sıfıra çevirmez', () => {
    expect(cat().setDeliveryReminderDays(3)).toBe(true);
    expect(cat().settings.deliveryReminderDays).toBe(3);
    expect(cat().setDeliveryReminderDays(0)).toBe(true);
    expect(cat().settings.deliveryReminderDays).toBe(0);
    expect(cat().setDeliveryReminderDays(null)).toBe(true);
    expect(cat().settings.deliveryReminderDays).toBeNull();
  });

  it('kesirli, eksi ve sonlu olmayan değer reddedilir, ayar olduğu gibi kalır', () => {
    cat().setDeliveryReminderDays(3);
    expect(cat().setDeliveryReminderDays(2.5)).toBe(false);
    expect(cat().setDeliveryReminderDays(-1)).toBe(false);
    expect(cat().setDeliveryReminderDays(Number.NaN)).toBe(false);
    expect(cat().setDeliveryReminderDays(Number.POSITIVE_INFINITY)).toBe(false);
    expect(cat().settings.deliveryReminderDays).toBe(3);
  });

  it('aynı değer no-op: settings referansı değişmez', () => {
    cat().setDeliveryReminderDays(3);
    const before = cat().settings;
    expect(cat().setDeliveryReminderDays(3)).toBe(true);
    expect(cat().settings).toBe(before);
  });
});
