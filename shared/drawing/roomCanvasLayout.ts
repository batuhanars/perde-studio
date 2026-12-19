import type { Window } from '../domain/types';
import { windowFrameHeight, windowWidthUnits } from './windowWidth';

/**
 * Odanın pencerelerinin tuvaldeki yerleşimi (Web D5): tabletin `CanvasContent`indeki hesapla AYNI kaynaktan
 * (`windowWidthUnits`, `windowFrameHeight`, `canvasPosition` × taban kutu). Birim `baseBoxDp`nin birimidir
 * (panelde `REFERENCE_WINDOW_BOX_DP`); iç boşluk yok, Sığdır kendi payını ekler.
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

export function roomCanvasLayout(windows: readonly Window[], baseBoxDp: number): RoomCanvasLayout {
  const items = windows.map((win): RoomCanvasItem => ({
    windowId: win.id,
    x: win.canvasPosition.x * baseBoxDp,
    y: win.canvasPosition.y * baseBoxDp,
    width: windowWidthUnits(win, baseBoxDp) * baseBoxDp,
    height: windowFrameHeight(win, baseBoxDp),
  }));
  if (items.length === 0) return { items, bounds: { x: 0, y: 0, width: 0, height: 0 } };
  const left = Math.min(...items.map((item) => item.x));
  const top = Math.min(...items.map((item) => item.y));
  const right = Math.max(...items.map((item) => item.x + item.width));
  const bottom = Math.max(...items.map((item) => item.y + item.height));
  return { items, bounds: { x: left, y: top, width: right - left, height: bottom - top } };
}
