/**
 * Tuvaldeki pencere yerleşimiyle ilgili saf geometri (G10f, contract §7m).
 * Ayrı dosyada — `windowOutlineGeometry.ts`/`productLayerGeometry.ts` ile
 * aynı gerekçe: Skia/RN import eden dosyalar test edilirken bütün render
 * ağacını yüklemesin diye saf hesap ayrı tutuluyor.
 */

export interface CanvasPoint {
  x: number;
  y: number;
}

/** `useCanvasViewport`teki `Viewport`in aynısı — tekrar tanımlanmadı, oradan alınır. */
export interface ViewportTransform {
  scale: number;
  x: number;
  y: number;
}

export interface PositionedWindow {
  id: string;
  canvasPosition: CanvasPoint;
}

/** Bir pencere kutusunun genişliği, `canvasPosition` biriminde — her zaman `1` (kutular ölçeklenmiyor). */
const BOX_WIDTH_UNITS = 1;

/**
 * Seçili pencerenin/boş tuvalin gerçek piksel boyutunu hesaplar — "SIĞDIR"
 * (`useCanvasViewport.fit`) bunu kullanır (contract §7m: "içerik sınırını
 * pencerelerin GERÇEK KONUMLARINDAN hesaplar"; eskiden `onLayout` ile
 * ölçülen, ama pencereler artık mutlak konumlandığı için (hepsi
 * `position:absolute`) ebeveynin kendi boyutuna katkı yapmayan bir
 * kapsayıcıdan doğru ölçü gelmiyordu).
 *
 * **Basitleştirme (DEV kararı):** sınır `(0,0)` kökeninden itibaren
 * hesaplanır — `nextWindowPosition` yeni pencereleri hep `x ≥ 0, y = 0`e
 * yerleştirdiği için normal kullanımda bu doğru. Kullanıcı bir pencereyi
 * sürükleyip köken öncesine (negatif x/y) taşırsa "SIĞDIR" o pencereyi tam
 * ortalamayabilir — contract "sınır yok, çakışma engeli yok" diyor ama bu
 * belirli senaryo için ayrı bir hesap istemiyor; sahada nadir ve zararsız
 * bir görsel kusur (pencere hâlâ görünür kalır, yalnız merkezleme kayar).
 */
export function windowsContentSize(
  windows: readonly PositionedWindow[],
  boxWidth: number,
  boxAspectRatio: number,
  padding: { top: number; right: number; bottom: number; left: number }
): { width: number; height: number } {
  if (windows.length === 0) {
    return { width: padding.left + padding.right, height: padding.top + padding.bottom };
  }

  const boxHeight = boxWidth / boxAspectRatio;
  const maxRightUnits = Math.max(...windows.map((win) => win.canvasPosition.x + BOX_WIDTH_UNITS));
  const maxBottomUnits = Math.max(...windows.map((win) => win.canvasPosition.y));

  return {
    width: padding.left + Math.max(maxRightUnits, 0) * boxWidth + padding.right,
    height: padding.top + Math.max(maxBottomUnits, 0) * boxWidth + boxHeight + padding.bottom,
  };
}

/**
 * Bir dokunma noktasının hangi pencerenin üstünde olduğunu bulur — jest
 * ayrımının temeli (contract §7m: "zoom/ötelemeyle dönüştürülmüş nokta →
 * pencere id ya da null").
 *
 * `touchPoint`: tuval GÖRÜNTÜ ALANINA göre yerel piksel (viewport'un kendi
 * `left`/`top`sı, `useCanvasViewport`'un `transformOrigin:'top left'`
 * varsayımıyla aynı uzayda). Önce viewport dönüşümü TERS çevrilir (`screen
 * = translate + scale × world` ⇒ `world = (screen − translate) / scale`),
 * sonra tuval iç boşluğu düşülür, sonra kutu genişliğine bölünüp
 * `canvasPosition` birimine (kutu genişliği = 1) çevrilir.
 *
 * Çakışan pencerelerde **seçili olan kazanır** (contract: "seçili pencere
 * diğerlerinin üstünde çizilir") — `selectedWindowId` eşleşen bir sonuç
 * bulunursa hemen döner; yoksa dizideki İLK eşleşen döner (deterministik,
 * ama pencereler çakışmadıkça pratikte hiç ayrım yapmaz).
 */
export function hitTestWindow(
  touchPoint: CanvasPoint,
  viewport: ViewportTransform,
  padding: { top: number; left: number },
  boxWidth: number,
  boxAspectRatio: number,
  windows: readonly PositionedWindow[],
  selectedWindowId: string | null
): string | null {
  if (boxWidth <= 0 || viewport.scale <= 0) return null;

  const worldX = (touchPoint.x - viewport.x) / viewport.scale;
  const worldY = (touchPoint.y - viewport.y) / viewport.scale;

  const unitX = (worldX - padding.left) / boxWidth;
  const unitY = (worldY - padding.top) / boxWidth;
  const boxHeightUnits = BOX_WIDTH_UNITS / boxAspectRatio;

  let fallback: string | null = null;
  for (const win of windows) {
    const withinX = unitX >= win.canvasPosition.x && unitX <= win.canvasPosition.x + BOX_WIDTH_UNITS;
    const withinY = unitY >= win.canvasPosition.y && unitY <= win.canvasPosition.y + boxHeightUnits;
    if (!withinX || !withinY) continue;

    if (win.id === selectedWindowId) return win.id;
    if (fallback === null) fallback = win.id;
  }

  return fallback;
}
