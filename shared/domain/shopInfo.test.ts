import { defaultShopSettings, isLogoWithinLimit, LOGO_MAX_DATA_URI_LENGTH } from './catalog';
import { applyShopInfo } from './shopInfo';

const PNG = 'data:image/png;base64,AAAA';

describe('applyShopInfo', () => {
  const base = defaultShopSettings();

  it('metinleri kırpar, boşları null yapar', () => {
    const next = applyShopInfo(base, { name: '  Yıldırım Perde  ', address: '   ', phone: '0532 ' });
    expect(next).toMatchObject({ shopName: 'Yıldırım Perde', shopAddress: null, shopPhone: '0532' });
  });

  it('aynı değerde null döner (değişiklik yok)', () => {
    const current = { ...base, shopName: 'A', shopPhone: '1' };
    expect(applyShopInfo(current, { name: ' A ', address: '', phone: '1' })).toBeNull();
  });

  it('verilmeyen vergi alanları ve logo mevcut kalır', () => {
    const current = { ...base, shopName: 'A', shopTaxOffice: 'Osmangazi', shopTaxNumber: '123', shopLogo: PNG };
    const next = applyShopInfo(current, { name: 'B', address: '', phone: '' });
    expect(next).toMatchObject({ shopTaxOffice: 'Osmangazi', shopTaxNumber: '123', shopLogo: PNG });
  });

  it('vergi alanları boş verilince null olur', () => {
    const current = { ...base, shopName: 'A', shopTaxOffice: 'Osmangazi', shopTaxNumber: '123' };
    const next = applyShopInfo(current, { name: 'A', address: '', phone: '', taxOffice: '', taxNumber: '  ' });
    expect(next).toMatchObject({ shopTaxOffice: null, shopTaxNumber: null });
  });

  it('logo PNG data URI değilse null sayılır; null kaldırır', () => {
    const current = { ...base, shopName: 'A', shopLogo: PNG };
    expect(applyShopInfo(current, { name: 'A', address: '', phone: '', logo: 'http://x/y.png' })).toMatchObject({ shopLogo: null });
    expect(applyShopInfo(current, { name: 'A', address: '', phone: '', logo: null })).toMatchObject({ shopLogo: null });
  });

  it('girdiyi değiştirmez', () => {
    const current = { ...base, shopName: 'A' };
    const snapshot = { ...current };
    applyShopInfo(current, { name: 'B', address: '', phone: '' });
    expect(current).toEqual(snapshot);
  });
});

describe('isLogoWithinLimit', () => {
  const prefix = 'data:image/png;base64,';
  it('sınırda geçer, bir fazlası geçmez', () => {
    expect(LOGO_MAX_DATA_URI_LENGTH).toBe(262144);
    expect(isLogoWithinLimit(prefix + 'A'.repeat(LOGO_MAX_DATA_URI_LENGTH - prefix.length))).toBe(true);
    expect(isLogoWithinLimit(prefix + 'A'.repeat(LOGO_MAX_DATA_URI_LENGTH - prefix.length + 1))).toBe(false);
  });
  it('null geçerli (logo yok)', () => {
    expect(isLogoWithinLimit(null)).toBe(true);
  });
});
