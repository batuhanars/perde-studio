import { createSegment, createWindow } from '@shared/domain/window';
import { windowFrameHeight, windowWidthUnits } from '@shared/drawing/windowWidth';
import { configureIdGenerator } from '@shared/lib/id';

import { clampToContent, fieldRect, focusViewport, isFitted, swipeStep } from './phoneViewport';

let counter = 0;
configureIdGenerator(() => `v-${++counter}`);

const VIEW = { width: 412, height: 330 };
const PADDING = { left: 8, top: 8 };
const BOX = 412;

function visible(rect: { left: number; top: number; width: number; height: number }, v: { scale: number; x: number; y: number }) {
  const left = rect.left * v.scale + v.x;
  const top = rect.top * v.scale + v.y;
  return left >= 0 && top >= 0 && left + rect.width * v.scale <= VIEW.width && top + rect.height * v.scale <= VIEW.height;
}

describe('fieldRect', () => {
  it.each([1, 3, 7, 12])('%i parçada her ölçü kutusu pencerenin içinde, soldan sağa sıralı', (count) => {
    const win = { ...createWindow([]), widthSegments: Array.from({ length: count }, (_, i) => createSegment(i % 2 === 0 ? 'wall' : 'glass', i)) };
    const frame = BOX * windowWidthUnits(win, BOX);
    const rects = win.widthSegments.map((s) => fieldRect(win, BOX, { windowId: win.id, kind: 'width', segmentId: s.id }, PADDING)!);
    rects.forEach((rect, index) => {
      expect(rect.left).toBeGreaterThanOrEqual(PADDING.left);
      expect(rect.left + rect.width).toBeLessThanOrEqual(PADDING.left + frame);
      if (index > 0) expect(rect.left).toBeGreaterThan(rects[index - 1].left);
    });
    for (const side of ['left', 'right'] as const) {
      const rect = fieldRect(win, BOX, { windowId: win.id, kind: 'height', side }, PADDING)!;
      expect(rect.left + rect.width).toBeLessThanOrEqual(PADDING.left + frame);
      expect(rect.top + rect.height).toBeLessThanOrEqual(PADDING.top + windowFrameHeight(win, BOX));
    }
  });

  it('olmayan parça null', () => {
    const win = createWindow([]);
    expect(fieldRect(win, BOX, { windowId: win.id, kind: 'width', segmentId: 'yok' }, PADDING)).toBeNull();
  });
});

describe('focusViewport', () => {
  const content = { width: 1300, height: 420 };
  const fitted = { scale: 0.3, x: 11, y: 100 };

  it('küçük kutuyu dokunulabilir boya büyütür ve görünür yapar', () => {
    const rect = { left: 900, top: 50, width: 60, height: 48 };
    const next = focusViewport(fitted, rect, content, VIEW);
    expect(next.scale).toBe(1);
    expect(visible(rect, next)).toBe(true);
  });

  it('zaten büyük ve görünür kutuda görüntü oynamaz', () => {
    const current = { scale: 1.2, x: -100, y: -10 };
    expect(focusViewport(current, { left: 150, top: 50, width: 60, height: 48 }, content, VIEW)).toEqual(current);
  });

  it('köşedeki yüzen düğmelerin (Geri Al, Sığdır) altında kalacak kutuyu yukarı alır', () => {
    const rect = { left: 10, top: 260, width: 60, height: 48 };
    const next = focusViewport({ scale: 1, x: 0, y: 0 }, rect, { width: 1300, height: 600 }, VIEW);
    expect(rect.top * next.scale + next.y + rect.height).toBeLessThanOrEqual(VIEW.height - 52);
  });

  it('dışarıdaki kutuya kayar, büyütmeyi korur', () => {
    const rect = { left: 1200, top: 300, width: 60, height: 48 };
    const next = focusViewport({ scale: 2, x: 0, y: 0 }, rect, content, VIEW);
    expect(next.scale).toBe(2);
    expect(visible(rect, next)).toBe(true);
  });
});

describe('clampToContent', () => {
  it('sığan içerik ortalanır, büyük içerik ekrandan kaçmaz', () => {
    expect(clampToContent({ scale: 1, x: 500, y: 500 }, { width: 212, height: 130 }, VIEW)).toEqual({ scale: 1, x: 100, y: 100 });
    expect(clampToContent({ scale: 1, x: 50, y: -999 }, { width: 800, height: 600 }, VIEW)).toEqual({ scale: 1, x: 0, y: -270 });
  });
});

describe('sığma ve kaydırma', () => {
  it('sığma ölçeğinde (küçük payla) pencere değiştirilebilir', () => {
    expect(isFitted(0.8, 0.8)).toBe(true);
    expect(isFitted(0.805, 0.8)).toBe(true);
    expect(isFitted(1, 0.8)).toBe(false);
  });

  it('yalnız belirgin yatay kaydırma pencere değiştirir', () => {
    expect(swipeStep(-80, 10)).toBe(1);
    expect(swipeStep(80, 10)).toBe(-1);
    expect(swipeStep(-40, 0)).toBe(0);
    expect(swipeStep(-80, 70)).toBe(0);
  });
});
