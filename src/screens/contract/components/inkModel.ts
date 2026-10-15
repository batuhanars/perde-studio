import { Skia, type SkPath } from '@shopify/react-native-skia';

/**
 * Canlı imza çizgisinin modeli (Sözleşme + İmza S-h). Hareket başına React
 * durumu DEĞİŞMEZ: noktalar bir diziye, çizgi bir Skia yoluna yazılır; yalnız
 * çizim yüzeyi (`InkSurface`) abone olup kare başına bir kez yeniden çizilir
 * (`requestAnimationFrame` ile sıkıştırılır). Modal, düğmeler ve ekranın geri
 * kalanı hareket sırasında yeniden render edilmez.
 *
 * Yalnız nokta koordinatı tutulur: zaman, hız, basınç yok (S-b).
 */
export interface InkModel {
  /** Çizgiler: her biri düz `[x0, y0, x1, y1, ...]` (alan koordinatında, ham). */
  strokes: number[][];
  /** Ekranda gösterilen yol; her karede `copy()` ile Skia'ya yeni kimlikle verilir. */
  path: SkPath;
  beginStroke: (x: number, y: number) => void;
  extendStroke: (x: number, y: number) => void;
  clear: () => void;
  subscribe: (listener: () => void) => () => void;
  dispose: () => void;
}

export function createInkModel(onChange: (model: InkModel) => void): InkModel {
  const listeners = new Set<() => void>();
  let frame: number | null = null;
  let path = Skia.Path.Make();

  const flush = () => {
    frame = null;
    listeners.forEach((listener) => listener());
    onChange(model);
  };
  const schedule = () => {
    if (frame === null) frame = requestAnimationFrame(flush);
  };

  const model: InkModel = {
    strokes: [],
    get path() {
      return path;
    },
    beginStroke: (x, y) => {
      model.strokes.push([x, y]);
      path.moveTo(x, y);
      // Tek dokunuş da görünsün: sıfır uzunluklu çizgi yuvarlak uçla nokta olur.
      path.lineTo(x, y);
      schedule();
    },
    extendStroke: (x, y) => {
      const current = model.strokes[model.strokes.length - 1];
      if (current === undefined) return;
      current.push(x, y);
      path.lineTo(x, y);
      schedule();
    },
    clear: () => {
      model.strokes = [];
      path = Skia.Path.Make();
      schedule();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    dispose: () => {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      listeners.clear();
    },
  };
  return model;
}
