import { isPhoneSize, usesPhoneLayout } from './deviceLayout';

describe('isPhoneSize', () => {
  it('kısa kenar 600 dp altındaysa telefon', () => {
    expect(isPhoneSize(412, 915)).toBe(true);
    expect(isPhoneSize(360, 800)).toBe(true);
    expect(isPhoneSize(599, 1000)).toBe(true);
  });

  it('600 dp ve üstü tablet', () => {
    expect(isPhoneSize(600, 960)).toBe(false);
    expect(isPhoneSize(1280, 800)).toBe(false);
  });

  it('ekran dönünce karar değişmez', () => {
    expect(isPhoneSize(915, 412)).toBe(isPhoneSize(412, 915));
    expect(isPhoneSize(800, 1280)).toBe(isPhoneSize(1280, 800));
  });
});

describe('usesPhoneLayout', () => {
  it('yalnız anahtar açık VE cihaz telefonken; anahtar kapalıyken telefon da tablet düzenini görür', () => {
    expect(usesPhoneLayout(true, true)).toBe(true);
    expect(usesPhoneLayout(true, false)).toBe(false);
    expect(usesPhoneLayout(false, true)).toBe(false);
  });
});
