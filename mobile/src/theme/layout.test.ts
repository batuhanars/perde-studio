import { logoInnerSize, logoInset, BRAND_BADGE, railBadgeSize, railLogoSize, SCREEN_BOTTOM_GAP, watermarkSize, withBottomInset } from './layout';

describe('withBottomInset', () => {
  it('cihazda alt güvenli alan yokken (ör. eski Android, gezinme çubuğu yok) tasarım boşluğunu değiştirmez', () => {
    expect(withBottomInset(20, 0)).toBe(20);
  });

  it('SM-X210 PM taramasındaki inset ile tasarım boşluğunun üstüne ekler (contract §12a)', () => {
    // Ölçülen inset 64 px / 213 yoğunluk ≈ 30 dp.
    expect(withBottomInset(20, 30)).toBe(50);
  });

  it('her çağıran kendi TASARIM boşluğunu korur — ortak değil', () => {
    expect(withBottomInset(16, 30)).toBe(46); // AddRoomButton (pb-4)
    expect(withBottomInset(20, 30)).toBe(50); // ZoomControls (EDGE_OFFSET) / AppRail (py-5)
  });

  it('negatif inset (savunma — cihazda olmamalı) tasarım boşluğunun ALTINA düşürmez', () => {
    expect(withBottomInset(20, -10)).toBe(20);
    expect(withBottomInset(SCREEN_BOTTOM_GAP, 30)).toBe(46); // Teslim X: ekran dibi boşluğu
  });
});

describe('railBadgeSize', () => {
  it('yer bolken menü genişliğinin %44ü (taslak: 396 px menüde 176 px)', () => {
    expect(railBadgeSize(396, 800)).toBeCloseTo(396 * BRAND_BADGE.railWidthRatio, 5);
    expect(railBadgeSize(396, 800)).toBeCloseTo(174.24, 2);
  });

  it('boş yükseklik yetmiyorsa kalan boşluğa (alt boşluk düşülerek) küçülür', () => {
    const size = railBadgeSize(300, 120);
    expect(size).toBeCloseTo(120 - 300 * BRAND_BADGE.railBottomGapRatio, 5);
  });

  it('asgari boyutun altına inecekse gizlenir (null), menü öğeleri itilmez', () => {
    expect(railBadgeSize(300, 60)).toBeNull();
    expect(railBadgeSize(300, 0)).toBeNull();
    expect(railBadgeSize(300, -40)).toBeNull();
  });

  it('menü genişliği henüz ölçülmediyse gizli', () => {
    expect(railBadgeSize(0, 500)).toBeNull();
  });
});

describe('watermarkSize', () => {
  it('kısa kenarın %25i', () => {
    expect(watermarkSize(1000, 800)).toBe(200);
    expect(watermarkSize(600, 900)).toBe(150);
  });

  it('ölçü yokken 0', () => {
    expect(watermarkSize(0, 500)).toBe(0);
    expect(watermarkSize(500, 0)).toBe(0);
  });
});

describe('logo iç payı (AL3b)', () => {
  it('pay kutunun %8i, iç kenar kutu eksi iki pay', () => {
    expect(logoInset(100)).toBeCloseTo(8);
    expect(logoInnerSize(100)).toBeCloseTo(84);
    expect(logoInnerSize(56)).toBeCloseTo(56 - 2 * 4.48);
  });

  it('ölçülmemiş kutuda (0, eksi) pay yok', () => {
    expect(logoInset(0)).toBe(0);
    expect(logoInset(-5)).toBe(0);
    expect(logoInnerSize(0)).toBe(0);
  });
});

describe('railLogoSize', () => {
  it('menü genişliği ölçülmediyse asgari (56)', () => {
    expect(railLogoSize(0)).toBe(56);
    expect(railLogoSize(-10)).toBe(56);
  });

  it('genişliğin %40ı', () => {
    expect(railLogoSize(180)).toBe(72);
  });

  it('azami 96ya sıkışır', () => {
    expect(railLogoSize(240)).toBe(96);
    expect(railLogoSize(1000)).toBe(96);
  });

  it('aşırı dar menüde asgari 56 altına inmez', () => {
    expect(railLogoSize(50)).toBe(56);
  });
});
