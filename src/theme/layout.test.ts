import { withBottomInset } from './layout';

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
    expect(withBottomInset(20, 30)).toBe(50); // ZoomControls (EDGE_OFFSET) / CustomerRail (py-5)
  });

  it('negatif inset (savunma — cihazda olmamalı) tasarım boşluğunun ALTINA düşürmez', () => {
    expect(withBottomInset(20, -10)).toBe(20);
  });
});
