import {
  ACTIONS_WIDTH,
  MIN_INFO_WIDTH,
  MORE_BUTTON_WIDTH,
  ROW_GAP,
  shouldStackCustomerActions,
} from './customerInfoLayout';

describe('shouldStackCustomerActions', () => {
  /** Düğme grubunun yan yana sığması için gereken en küçük satır genişliği. */
  const EXACT_FIT = MIN_INFO_WIDTH + ROW_GAP + ACTIONS_WIDTH + ROW_GAP + MORE_BUTTON_WIDTH;

  it('1280dp tablette (PM cihazı) düğmeleri alt satıra İNDİRMEZ', () => {
    // Contract §7b-3'ün düzeltmesinin kendisi: bu genişlikte aynı satır, sağda.
    // 1280 ekran - rail ~198.6 - kart kenar boşluğu 48 - iç boşluk 40 ≈ 993.
    expect(shouldStackCustomerActions({ rowWidth: 993 })).toBe(false);
  });

  it('tam sınırda (bilgi bloğuna tam taban genişliği kalıyor) aynı satırda tutar', () => {
    expect(shouldStackCustomerActions({ rowWidth: EXACT_FIT })).toBe(false);
  });

  it('sınırın 1dp altında alt satıra indirir', () => {
    expect(shouldStackCustomerActions({ rowWidth: EXACT_FIT - 1 })).toBe(true);
  });

  it('gerçekten dar ekranda alt satıra indirir', () => {
    expect(shouldStackCustomerActions({ rowWidth: 500 })).toBe(true);
  });

  it('ölçülmemiş satırda (0) aynı satırda tutar — geniş tablet varsayılanı', () => {
    expect(shouldStackCustomerActions({ rowWidth: 0 })).toBe(false);
  });

  it('negatif genişlikte (savunma) aynı satırda tutar', () => {
    expect(shouldStackCustomerActions({ rowWidth: -10 })).toBe(false);
  });

  it('eşik sabitlerden türetilir — daha geniş bir bilgi bloğu istenirse karar değişir', () => {
    expect(shouldStackCustomerActions({ rowWidth: EXACT_FIT, minInfoWidth: MIN_INFO_WIDTH + 1 })).toBe(true);
  });

  it('düğme grubu genişleyince eşik de büyür', () => {
    expect(shouldStackCustomerActions({ rowWidth: EXACT_FIT, actionsWidth: ACTIONS_WIDTH + 1 })).toBe(true);
  });

  it('MIN_INFO_WIDTH avatar + iki sütunun toplamıdır (elle yazılmış sayı değil)', () => {
    expect(MIN_INFO_WIDTH).toBe(66 + 20 + 160 + 20 + 220);
  });

  it('⋮ düğmesi dokunma hedefi sınırının (44dp, F0-10) altına düşmez', () => {
    expect(MORE_BUTTON_WIDTH).toBeGreaterThanOrEqual(44);
  });
});
