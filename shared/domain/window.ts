import { newId } from '../lib/id';
import type { CanvasPosition, SegmentKind, WidthSegment, Window } from './types';

/**
 * Pencereler arası aralık, **pencere kutusu genişliği biriminde** (contract
 * §7m G10f: `x = maxRight + 96/390`). 96 tasarımın pencereler arası boşluğu
 * (px), 390 bizim referans kutu genişliğimiz (`LAYOUT.windowBox`, G5b) —
 * ikisi de tasarımdan, oranları burada sabit.
 */
export const GAP_UNITS = 96 / 390;

/**
 * Konumlanmış bir pencere: `widthUnits` kutunun `canvasPosition` birimindeki
 * genişliği. Kutu genişliği parça sayısıyla büyüdüğü için (§3e-2,
 * `windowWidthUnits`) pencereden pencereye değişir; dp sabitlerini bilen
 * katman bunu hesaplayıp verir, domain dp bilmez.
 */
export interface PlacedWindow {
  canvasPosition: CanvasPosition;
  widthUnits: number;
}

/**
 * Yeni eklenecek pencerenin tuval konumunu üretir (F0-2 + G10f, contract
 * §7m). Oda boşsa `(0, 0)`; değilse en sağdaki pencerenin (KENDİ genişliğinin) sağına, tasarımın
 * aralığıyla yerleşir. **Yalnız yatayda otomatik** — `y` her zaman `0`;
 * dikey yerleşim yalnız kullanıcının sürüklemesiyle değişir (G10f'te
 * satır kaydırma/otomatik grid yok, serbest tuval).
 *
 * Saf fonksiyon — Skia/RN'den habersiz, `Window[]`in yalnız `canvasPosition`
 * alanını okur. `createWindow` çağırır.
 */
export function nextWindowPosition(existingWindows: readonly PlacedWindow[]): CanvasPosition {
  if (existingWindows.length === 0) return { x: 0, y: 0 };

  const maxRight = Math.max(...existingWindows.map((win) => win.canvasPosition.x + win.widthUnits));
  return { x: maxRight + GAP_UNITS, y: 0 };
}

/**
 * Yeni genişlik parçası. `width: null` doğar (F0-6) — ekranda `?` görünür.
 * `sortIndex` çağıranın verdiği sıra; store ekleme sonrası `reindex` ile de
 * kesintisiz numaralar, bu yalnız ilk değeri.
 */
export function createSegment(kind: SegmentKind, sortIndex: number): WidthSegment {
  return { id: newId(), sortIndex, kind, width: null, note: null };
}

/**
 * Yeni pencere (Ölçü Modeli v2 §2a/1): **Duvar · Cam · Duvar** doğar, üç
 * genişlik ve iki yükseklik `null` (yani 5 eksik ölçü). Perdecinin en sık
 * kurduğu dizi bu; farklısını "+ Duvar" / "+ Cam" ile kendisi kurar.
 *
 * `existingWindows` odanın mevcut pencereleri: sıra numarası sayıdan,
 * tuval konumu `nextWindowPosition`ten gelir — ikisi de tek yerde hesaplansın
 * diye çağıran taraf (store) bunları ayrıca bilmez. Doğuşta ürün yok
 * (§2a/1); fon ve mekanikleri perdeci "Perde Ekle"den ekler.
 */
export function createWindow(existingWindows: readonly PlacedWindow[]): Window {
  const kinds: SegmentKind[] = ['wall', 'glass', 'wall'];
  return {
    id: newId(),
    sortIndex: existingWindows.length,
    widthSegments: kinds.map((kind, index) => createSegment(kind, index)),
    leftHeight: null,
    rightHeight: null,
    productLayers: [],
    note: null,
    canvasPosition: nextWindowPosition(existingWindows),
  };
}

/**
 * Oda kartının alt satırı (Tasarım Uyumu K2): "N pencere". Tekil/çoğul ayrımı
 * yok (Türkçe: "1 pencere", "2 pencere"); sıfır da "0 pencere".
 */
export function windowCountLabel(count: number): string {
  return `${count} pencere`;
}
