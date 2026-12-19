import type { Window } from '../domain/types';
import { GAP_UNITS } from '../domain/window';
import { windowFrameHeight, windowWidthUnits } from './windowWidth';

/**
 * Odanın pencerelerinin tuvaldeki yerleşimi (Web D5): tabletin `CanvasContent`indeki hesapla AYNI kaynaktan
 * (`windowWidthUnits`, `windowFrameHeight`, `canvasPosition` × taban kutu). Birim `baseBoxDp`nin birimidir
 * (panelde `REFERENCE_WINDOW_BOX_DP`); iç boşluk yok, Sığdır kendi payını ekler.
 *
 * Çakışma çözümü (yalnız GÖSTERİM, `canvasPosition` verisi değişmez): ölçü girildikçe pencere kutusu büyür
 * (`windowWidthUnits`); tablette perdeci sürükleyip ayırır, panelde sürükleme yok. Aynı satırdaki (dikey aralıkları
 * kesişen) bir pencere solundakiyle çakışıyorsa ya da aralarındaki boşluk `GAP_UNITS`ten azsa, o ve sağındakiler
 * boşluğu sağlayacak kadar sağa kaydırılır. Çakışma yoksa yerleşim tabletle aynıdır.
 */
export interface RoomCanvasItem {
  windowId: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface CanvasBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoomCanvasLayout {
  items: RoomCanvasItem[];
  /** Bütün pencerelerin sınır kutusu; pencere yoksa sıfır kutu. */
  bounds: CanvasBounds;
}

function pushOverlapsRight(items: RoomCanvasItem[], windows: readonly Window[], baseBoxDp: number): RoomCanvasItem[] {
  const gap = GAP_UNITS * baseBoxDp;
  const order = items
    .map((_, index) => index)
    .sort((a, b) => items[a].x - items[b].x || windows[a].sortIndex - windows[b].sortIndex || a - b);
  const placed: RoomCanvasItem[] = [];
  const result = items.slice();
  for (const index of order) {
    let x = items[index].x;
    for (const other of placed) {
      const sameRow = items[index].y < other.y + other.height && other.y < items[index].y + items[index].height;
      if (sameRow) x = Math.max(x, other.x + other.width + gap);
    }
    result[index] = { ...items[index], x };
    placed.push(result[index]);
  }
  return result;
}

export function roomCanvasLayout(windows: readonly Window[], baseBoxDp: number): RoomCanvasLayout {
  const raw = windows.map((win): RoomCanvasItem => ({
    windowId: win.id,
    x: win.canvasPosition.x * baseBoxDp,
    y: win.canvasPosition.y * baseBoxDp,
    width: windowWidthUnits(win, baseBoxDp) * baseBoxDp,
    height: windowFrameHeight(win, baseBoxDp),
  }));
  const items = pushOverlapsRight(raw, windows, baseBoxDp);
  if (items.length === 0) return { items, bounds: { x: 0, y: 0, width: 0, height: 0 } };
  const left = Math.min(...items.map((item) => item.x));
  const top = Math.min(...items.map((item) => item.y));
  const right = Math.max(...items.map((item) => item.x + item.width));
  const bottom = Math.max(...items.map((item) => item.y + item.height));
  return { items, bounds: { x: left, y: top, width: right - left, height: bottom - top } };
}
