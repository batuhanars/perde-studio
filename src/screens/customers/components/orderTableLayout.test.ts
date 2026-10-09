import { computeOrderSummaryColumnWidth, ORDER_MORE_COLUMN_WIDTH, ORDER_SUMMARY_MIN_WIDTH } from './orderTableLayout';

describe('ORDER_MORE_COLUMN_WIDTH', () => {
  it('⋮ sütunu 44pt dokunma hedefidir (Kalıcılık contract §6c)', () => {
    expect(ORDER_MORE_COLUMN_WIDTH).toBe(44);
  });
});

describe('computeOrderSummaryColumnWidth', () => {
  it('ölçülmemiş kapsayıcıda (0) taban genişliğe düşer', () => {
    expect(computeOrderSummaryColumnWidth(0)).toBe(ORDER_SUMMARY_MIN_WIDTH);
  });

  it('negatif genişlikte (savunma) taban genişliğe düşer', () => {
    expect(computeOrderSummaryColumnWidth(-100)).toBe(ORDER_SUMMARY_MIN_WIDTH);
  });

  it('dört sabit sütuna bile yer yoksa taban genişliğe düşer', () => {
    // Sabit sütunlar toplamı 130+130+130+190+44 (⋮) = 624, artı satır iç
    // boşluğu 2*18 = 36 → 660; 500dp'de kalan negatif.
    expect(computeOrderSummaryColumnWidth(500)).toBe(ORDER_SUMMARY_MIN_WIDTH);
  });

  it('geniş kapsayıcıda kalan genişliği verir (sabit sütunlar VE satır iç boşluğu çıkarılmış)', () => {
    // 1280 - 2*18 (satır iç boşluğu) - 624 (sabit sütunlar, ⋮ dahil) = 620
    expect(computeOrderSummaryColumnWidth(1280)).toBe(620);
  });

  it('iç boşluk düşülmeseydi son sütun taşardı — bu regresyonun kendisi (cihazda ölçüldü)', () => {
    // Kök neden notu: `containerWidth` doğrudan sütun toplamına eşitlenirse
    // (iç boşluk çıkarılmadan) satırın kendi `px-[18px]`i yüzünden son sütun
    // dış kapsayıcının `overflow-hidden`ıyla kırpılıyordu (1280dp cihazda
    // "Durum" sütunu 190 yerine ~171dp ölçüldü). Doğru sonuç iç boşluk kadar
    // (36dp) daha dar olmalı — üstteki testle aynı değeri farklı bir
    // gerekçeyle doğruluyor.
    const withoutPaddingFix = 1280 - 624; // eski (hatalı) hesap
    expect(computeOrderSummaryColumnWidth(1280)).toBeLessThan(withoutPaddingFix);
  });
});
