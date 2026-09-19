import { computeKeypadPosition } from '../../../components/shared/keypadPosition';
import { computeSeriesFieldRect } from './seriesKeypadPosition';

describe('computeSeriesFieldRect', () => {
  const SCREEN = { width: 1280, height: 800 };
  const TOP_BAR_HEIGHT = 76;
  const MARGIN = 16;

  it('yatayda ekran genişliğinin kendisini döner (computeKeypadPosition sağa kırpsın diye)', () => {
    const rect = computeSeriesFieldRect(SCREEN, TOP_BAR_HEIGHT, MARGIN);
    expect(rect.x).toBe(SCREEN.width);
    expect(rect.width).toBe(0);
  });

  it('yükseklik 0, y "üst bar + kenar payı - FIELD_GAP"tır', () => {
    const rect = computeSeriesFieldRect(SCREEN, TOP_BAR_HEIGHT, MARGIN);
    expect(rect.height).toBe(0);
    // FIELD_GAP=8 (keypadPosition.ts) — computeKeypadPosition'ın "belowTop"u
    // (y + height + FIELD_GAP) tam topBarHeight+margin'e eşitlensin diye.
    expect(rect.y).toBe(TOP_BAR_HEIGHT + MARGIN - 8);
  });

  it('uçtan uca: computeKeypadPosition ile birlikte sağ kenara yaslı, üst barın hemen altında bir nokta üretir', () => {
    const rect = computeSeriesFieldRect(SCREEN, TOP_BAR_HEIGHT, MARGIN);
    const boxSize = { width: 480, height: 420 };

    const position = computeKeypadPosition(rect, SCREEN, boxSize, MARGIN);

    expect(position.x).toBe(SCREEN.width - MARGIN - boxSize.width);
    expect(position.y).toBe(TOP_BAR_HEIGHT + MARGIN);
  });

  it('farklı üst bar yüksekliği ve kenar payıyla da tutarlı çalışır', () => {
    const rect = computeSeriesFieldRect({ width: 1024, height: 768 }, 68, 20);
    const boxSize = { width: 400, height: 500 };

    const position = computeKeypadPosition(rect, { width: 1024, height: 768 }, boxSize, 20);

    expect(position.x).toBe(1024 - 20 - 400);
    expect(position.y).toBe(68 + 20);
  });
});
