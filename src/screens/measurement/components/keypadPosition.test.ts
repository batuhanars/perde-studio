import { computeKeypadPosition } from './keypadPosition';

const SCREEN = { width: 1280, height: 800 };
const BOX = { width: 400, height: 300 };
const MARGIN = 16;

describe('computeKeypadPosition (F0-7, contract §7f — konum hesaplanır, elle eşleştirilmez)', () => {
  it('altta yer varsa kutuyu alanın altına yerleştirir', () => {
    // Ekranın üst kısmında bir alan — altında bolca yer var.
    const field = { x: 100, y: 100, width: 120, height: 44 };
    const pos = computeKeypadPosition(field, SCREEN, BOX, MARGIN);

    expect(pos.y).toBeGreaterThan(field.y + field.height); // alanı örtmüyor
    expect(pos.y + BOX.height).toBeLessThanOrEqual(SCREEN.height - MARGIN);
  });

  it('altta yer yoksa kutuyu alanın üstüne yerleştirir', () => {
    // Ekranın alt kısmında bir alan — altına 300dp'lik kutu sığmaz.
    const field = { x: 100, y: 750, width: 120, height: 44 };
    const pos = computeKeypadPosition(field, SCREEN, BOX, MARGIN);

    expect(pos.y + BOX.height).toBeLessThanOrEqual(field.y); // alanı örtmüyor, üstte kalıyor
    expect(pos.y).toBeGreaterThanOrEqual(MARGIN);
  });

  it('ne altta ne üstte sığmıyorsa (çok kısa ekran) üst kenara sabitlenir, ekran dışına taşmaz', () => {
    const tinyScreen = { width: 1280, height: 320 }; // kutu (300) + iki alan payı sığmaz
    const field = { x: 100, y: 150, width: 120, height: 44 };
    const pos = computeKeypadPosition(field, tinyScreen, BOX, MARGIN);

    expect(pos.y).toBe(MARGIN);
    expect(pos.y).toBeGreaterThanOrEqual(0);
  });

  it('yatayda alana hizalanır (sol kenarlar çakışır) — normal durumda', () => {
    const field = { x: 300, y: 100, width: 120, height: 44 };
    const pos = computeKeypadPosition(field, SCREEN, BOX, MARGIN);

    expect(pos.x).toBe(field.x);
  });

  it('sağ kenardan taşacaksa ekran kenarına kenar boşluğuyla kırpılır', () => {
    // Alan ekranın sağına yakın — kutu (400 genişlik) sığmıyor.
    const field = { x: 1100, y: 100, width: 120, height: 44 };
    const pos = computeKeypadPosition(field, SCREEN, BOX, MARGIN);

    expect(pos.x + BOX.width).toBeLessThanOrEqual(SCREEN.width - MARGIN + 0.001);
    expect(pos.x).toBeLessThan(field.x); // sola kaydı
  });

  it('sol kenardan taşacaksa (negatif x) ekran kenarına kenar boşluğuyla kırpılır', () => {
    const field = { x: -50, y: 100, width: 120, height: 44 };
    const pos = computeKeypadPosition(field, SCREEN, BOX, MARGIN);

    expect(pos.x).toBe(MARGIN);
  });
});
