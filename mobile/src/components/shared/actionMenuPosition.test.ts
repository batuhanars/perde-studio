import { computeActionMenuPosition } from './actionMenuPosition';

const SCREEN = { width: 1280, height: 800 };
const MENU = { width: 220, height: 120 };
const MARGIN = 16;

describe('computeActionMenuPosition (G10k, contract §7m — ⋮ menüsü altta açılır, sığmazsa üstte)', () => {
  it('altta yer varsa düğmenin hemen altına açılır', () => {
    const anchor = { x: 100, y: 100, width: 44, height: 44 };
    const pos = computeActionMenuPosition(anchor, SCREEN, MENU, MARGIN);

    expect(pos.y).toBe(anchor.y + anchor.height);
  });

  it('altta yer yoksa düğmenin üstüne açılır', () => {
    const anchor = { x: 100, y: 750, width: 44, height: 44 };
    const pos = computeActionMenuPosition(anchor, SCREEN, MENU, MARGIN);

    expect(pos.y + MENU.height).toBeLessThanOrEqual(anchor.y);
    expect(pos.y).toBeGreaterThanOrEqual(MARGIN);
  });

  it('ne altta ne üstte sığmıyorsa (çok kısa ekran) üst kenara sabitlenir, ekran dışına taşmaz', () => {
    const tinyScreen = { width: 1280, height: 200 };
    const anchor = { x: 100, y: 90, width: 44, height: 44 };
    const pos = computeActionMenuPosition(anchor, tinyScreen, MENU, MARGIN);

    expect(pos.y).toBe(MARGIN);
    expect(pos.y).toBeGreaterThanOrEqual(0);
  });

  it('sağ kenarı düğmenin sağ kenarına hizalanır — normal durumda (contract: "satırın sağ kenarına hizalı")', () => {
    const anchor = { x: 300, y: 100, width: 44, height: 44 };
    const pos = computeActionMenuPosition(anchor, SCREEN, MENU, MARGIN);

    expect(pos.x + MENU.width).toBe(anchor.x + anchor.width);
  });

  it('sağ kenardan taşacaksa ekran kenarına kenar boşluğuyla kırpılır', () => {
    const anchor = { x: 1250, y: 100, width: 44, height: 44 };
    const pos = computeActionMenuPosition(anchor, SCREEN, MENU, MARGIN);

    expect(pos.x + MENU.width).toBeLessThanOrEqual(SCREEN.width - MARGIN + 0.001);
  });

  it('sol kenardan taşacaksa (geniş menü, dar aralık) ekran kenarına kenar boşluğuyla kırpılır', () => {
    const anchor = { x: 20, y: 100, width: 44, height: 44 };
    const wideMenu = { width: 500, height: 120 };
    const pos = computeActionMenuPosition(anchor, SCREEN, wideMenu, MARGIN);

    expect(pos.x).toBe(MARGIN);
  });

  it("align 'left' verilince düğmenin sol kenarından başlar, sağdan taşacaksa sağ kenarına hizalanır", () => {
    const anchor = { x: 400, y: 100, width: 110, height: 44 };
    expect(computeActionMenuPosition(anchor, SCREEN, MENU, MARGIN, 'left').x).toBe(400);
    expect(computeActionMenuPosition({ ...anchor, x: 1140 }, SCREEN, MENU, MARGIN, 'left').x).toBe(1140 + 110 - MENU.width);
  });
});
