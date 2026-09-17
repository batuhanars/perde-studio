import { computeModeCardWidth, MODE_CARD_GAP, MODE_CARD_MAX_WIDTH, MODE_CARD_MIN_WIDTH } from './modeCardLayout';

describe('computeModeCardWidth', () => {
  it('ölçülmemiş kapsayıcıda (0) taban genişliği döner', () => {
    expect(computeModeCardWidth(0)).toBe(MODE_CARD_MIN_WIDTH);
  });

  it('negatif genişlikte (savunma) taban genişliği döner', () => {
    expect(computeModeCardWidth(-10)).toBe(MODE_CARD_MIN_WIDTH);
  });

  it('geniş ekranda iki kart tasarım genişliğine (400) sığıyorsa üst sınırda kalır', () => {
    const width = computeModeCardWidth(2 * MODE_CARD_MAX_WIDTH + MODE_CARD_GAP + 400);
    expect(width).toBe(MODE_CARD_MAX_WIDTH);
  });

  it('orta genişlikte iki karta bölünmüş genişliği döner', () => {
    const containerWidth = 700;
    expect(computeModeCardWidth(containerWidth)).toBe((containerWidth - MODE_CARD_GAP) / 2);
  });

  it('dar ekranda taban genişliğin altına düşmez', () => {
    const width = computeModeCardWidth(300);
    expect(width).toBe(MODE_CARD_MIN_WIDTH);
  });

  it('tam sınırda (iki kart tam taban genişlikte) taban genişliği döner', () => {
    const containerWidth = MODE_CARD_MIN_WIDTH * 2 + MODE_CARD_GAP;
    expect(computeModeCardWidth(containerWidth)).toBe(MODE_CARD_MIN_WIDTH);
  });
});
