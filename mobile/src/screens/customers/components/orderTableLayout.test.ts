import { ROW_CHEVRON_WIDTH } from '../../../components/shared/rowChevronStyle';
import { computeOrderSummaryColumnWidth, computeResultColumnWidths, ORDER_CHEVRON_COLUMN_WIDTH, ORDER_MORE_COLUMN_WIDTH, ORDER_SUMMARY_MIN_WIDTH } from './orderTableLayout';

describe('ORDER_MORE_COLUMN_WIDTH', () => {
  it('⋮ sütunu 44pt dokunma hedefidir (Kalıcılık contract §6c)', () => {
    expect(ORDER_MORE_COLUMN_WIDTH).toBe(44);
  });
});

describe('› sütunu (Teslim Revize AL2)', () => {
  it('sütun genişliği ortak işaret tanımından gelir, ⋮den dar', () => {
    expect(ORDER_CHEVRON_COLUMN_WIDTH).toBe(ROW_CHEVRON_WIDTH);
    expect(ORDER_CHEVRON_COLUMN_WIDTH).toBeLessThan(ORDER_MORE_COLUMN_WIDTH);
  });

  it('Özet sütunu › kadar daralır, sütun toplamı satır iç genişliğini aşmaz', () => {
    const container = 1280;
    const summary = computeOrderSummaryColumnWidth(container);
    const total = 130 + 130 + 130 + summary + 190 + ORDER_CHEVRON_COLUMN_WIDTH + ORDER_MORE_COLUMN_WIDTH;
    expect(total).toBe(container - 36);
  });

  it('sonuç tablosunda arşiv görünümü ⋮ ayırır, aktif görünüm › ayırır', () => {
    const active = computeResultColumnWidths(1000, false);
    const archive = computeResultColumnWidths(1000, true);
    expect(active.customer + active.match + 100 + 130 + 190 + ORDER_CHEVRON_COLUMN_WIDTH).toBe(1000 - 36);
    expect(archive.customer + archive.match + 100 + 130 + 190 + ORDER_MORE_COLUMN_WIDTH).toBe(1000 - 36);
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
    // Sabit sütunlar toplamı 130+130+130+190+24 (›)+44 (⋮) = 648, artı satır iç
    expect(computeOrderSummaryColumnWidth(500)).toBe(ORDER_SUMMARY_MIN_WIDTH);
  });

  it('geniş kapsayıcıda kalan genişliği verir (sabit sütunlar VE satır iç boşluğu çıkarılmış)', () => {
    // 1280 - 2*18 (satır iç boşluğu) - 648 (sabit sütunlar, › ve ⋮ dahil) = 596
    expect(computeOrderSummaryColumnWidth(1280)).toBe(596);
  });

  it('iç boşluk düşülmeseydi son sütun taşardı — bu regresyonun kendisi (cihazda ölçüldü)', () => {
    // Kök neden notu: `containerWidth` doğrudan sütun toplamına eşitlenirse
    // (iç boşluk çıkarılmadan) satırın kendi `px-[18px]`i yüzünden son sütun
    // dış kapsayıcının `overflow-hidden`ıyla kırpılıyordu (1280dp cihazda
    // "Durum" sütunu 190 yerine ~171dp ölçüldü). Doğru sonuç iç boşluk kadar
    // (36dp) daha dar olmalı — üstteki testle aynı değeri farklı bir
    // gerekçeyle doğruluyor.
    const withoutPaddingFix = 1280 - 648; // eski (hatalı) hesap
    expect(computeOrderSummaryColumnWidth(1280)).toBeLessThan(withoutPaddingFix);
  });
});

describe('computeResultColumnWidths', () => {
  it('ölçülmemiş ve çok dar kapsayıcıda tabanlara düşer', () => {
    expect(computeResultColumnWidths(0, false)).toEqual({ customer: 100, match: 120 });
    expect(computeResultColumnWidths(400, true)).toEqual({ customer: 100, match: 120 });
  });

  it('geniş kapsayıcıda kalanı müşteri %38 / eşleşme kalan olarak paylaşır; toplam satır iç genişliğine eşit', () => {
    // Aktif görünüm (› sütunu 24): 1000 - 36 - (100+130+190+24) = 520; müşteri round(520*0.38)=198, eşleşme 322
    expect(computeResultColumnWidths(1000, false)).toEqual({ customer: 198, match: 322 });
    // ⋮ sütunu 44 alır: kalan 500 -> 190 / 310
    expect(computeResultColumnWidths(1000, true)).toEqual({ customer: 190, match: 310 });
  });
});
