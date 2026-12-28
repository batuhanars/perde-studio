import type { MeasureTarget } from '@shared/domain/measureTabOrder';
import type { Window } from '@shared/domain/types';
import {
  CHIP_MIN_OUTER_WIDTH,
  EDGE_STUB_HEIGHT,
  HEIGHT_COLUMN_WIDTH,
  LETTER_ROW_HEIGHT,
  NUMBER_ROW_HEIGHT,
  OUTLINE_STROKE,
  segmentDrawWeights,
  segmentDrawWidths,
  SLOT_DP,
  TOTAL_ROW_HEIGHT,
  windowFrameHeight,
  windowWidthUnits,
} from '@shared/drawing/windowWidth';

import { TOUCH } from '../../../theme/layout';
import type { Viewport } from '../hooks/useCanvasViewport';

export interface Rect {
  left: number;
  top: number;
  width: number;
  height: number;
}
interface Size {
  width: number;
  height: number;
}

/** Seçilen kutu bu ölçeğin altında gösterilmez: çipler 48-52dp, 1'de 44dp üstünde kalır. */
const FOCUS_SCALE = 1;
/** Kutu görüntü kenarına bundan yakınsa ortalanır (dp, kutu oranı değil dokunma payı). */
const FOCUS_MARGIN = 8;
/** Alt köşelerde yüzen "Geri Al" / "Sığdır" düğmeleri: kutu onların altında bırakılmaz. */
const FOCUS_BOTTOM_MARGIN = TOUCH.rowMin + 2 * FOCUS_MARGIN;
const FIT_TOLERANCE = 0.01;
const SWIPE_DISTANCE = 50;
const SWIPE_DOMINANCE = 1.5;

/**
 * Ölçü kutusunun tuval (dünya) koordinatındaki yeri; `WindowFrame`in çizdiği düzenle aynı shared sabit ve
 * fonksiyonlardan hesaplanır. Sıradaki alana geçişte dokunuş olmadığı için ölçülemez, hesaplanır.
 */
export function fieldRect(win: Window, boxWidth: number, field: MeasureTarget, padding: { left: number; top: number }): Rect | null {
  const frameWidth = boxWidth * windowWidthUnits(win, boxWidth);

  if (field.kind === 'width') {
    const index = win.widthSegments.findIndex((segment) => segment.id === field.segmentId);
    if (index < 0) return null;
    const widths = segmentDrawWidths(segmentDrawWeights(win.widthSegments), frameWidth - 2 * HEIGHT_COLUMN_WIDTH, SLOT_DP);
    const start = widths.slice(0, index).reduce((sum, width) => sum + width, 0);
    const center = HEIGHT_COLUMN_WIDTH + start + widths[index] / 2;
    return {
      left: padding.left + center - CHIP_MIN_OUTER_WIDTH / 2,
      top: padding.top + TOTAL_ROW_HEIGHT + LETTER_ROW_HEIGHT + 4,
      width: CHIP_MIN_OUTER_WIDTH,
      height: NUMBER_ROW_HEIGHT - 8,
    };
  }

  const bodyTop = TOTAL_ROW_HEIGHT + LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + EDGE_STUB_HEIGHT;
  const bodyHeight = windowFrameHeight(win, boxWidth) - bodyTop - OUTLINE_STROKE / 2;
  return {
    left: padding.left + (field.side === 'left' ? 0 : frameWidth - CHIP_MIN_OUTER_WIDTH),
    top: padding.top + bodyTop + (bodyHeight - (NUMBER_ROW_HEIGHT - 8)) / 2,
    width: CHIP_MIN_OUTER_WIDTH,
    height: NUMBER_ROW_HEIGHT - 8,
  };
}

/** Sığan eksen ortalanır; sığmayan eksende içerik görüntünün dışına kaçamaz. */
export function clampToContent(viewport: Viewport, content: Size, view: Size): Viewport {
  const axis = (offset: number, size: number, limit: number) =>
    size <= limit ? (limit - size) / 2 : Math.min(0, Math.max(limit - size, offset));
  return {
    scale: viewport.scale,
    x: axis(viewport.x, content.width * viewport.scale, view.width),
    y: axis(viewport.y, content.height * viewport.scale, view.height),
  };
}

/** Seçilen kutuyu görünür ve dokunulabilir yapar; zaten öyleyse görüntü oynamaz. */
export function focusViewport(current: Viewport, rect: Rect, content: Size, view: Size): Viewport {
  const scale = Math.max(current.scale, FOCUS_SCALE);
  const grew = scale !== current.scale;
  const axis = (offset: number, start: number, size: number, limit: number, endMargin: number) => {
    const from = start * scale + offset;
    const outside = from < FOCUS_MARGIN || from + size * scale > limit - endMargin;
    return grew || outside ? limit / 2 - (start + size / 2) * scale : offset;
  };
  const x = axis(current.x, rect.left, rect.width, view.width, FOCUS_MARGIN);
  const y = axis(current.y, rect.top, rect.height, view.height, FOCUS_BOTTOM_MARGIN);
  if (!grew && x === current.x && y === current.y) return current;
  return clampToContent({ scale, x, y }, content, view);
}

export function isFitted(scale: number, fitScale: number): boolean {
  return scale <= fitScale + FIT_TOLERANCE;
}

/** Yatay kaydırmanın pencere adımı: sola `+1`, sağa `-1`, belirsizse `0`. */
export function swipeStep(dx: number, dy: number): -1 | 0 | 1 {
  if (Math.abs(dx) <= SWIPE_DISTANCE || Math.abs(dx) <= SWIPE_DOMINANCE * Math.abs(dy)) return 0;
  return dx < 0 ? 1 : -1;
}
