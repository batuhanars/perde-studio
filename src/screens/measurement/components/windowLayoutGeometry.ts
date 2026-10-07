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
  /** Kutunun `canvasPosition` birimindeki genişliği (`windowWidthUnits`, §3e-2) — pencereden pencereye değişir. */
  widthUnits: number;
}

/**
 * Sayfa (ekran) konumunu tuval GÖRÜNTÜ ALANINA göre YEREL konuma çevirir
 * (G10g-1c, contract §7m "1c"). Girdi RN'in responder'dan BAĞIMSIZ tuttuğu
 * dokunma geçmişinden gelir (`touchHistory.touchBank[...].startPageX/Y`) —
 * `gestureState.x0/y0` DEĞİL: o yalnız `onResponderGrant`te dolu, karar
 * anında ("1b" cihazda doğrulandı) hep `0`. `viewOrigin`, görüntü alanının
 * `measureInWindow` ile ölçülen sayfa kökeni. Saf çıkarma ama tek yerde
 * dursun ki `useCanvasViewport` birim karışıklığına düşmesin ve dönüşüm
 * testlenebilsin.
 */
export function pageToViewPoint(pagePoint: CanvasPoint, viewOrigin: CanvasPoint): CanvasPoint {
  return { x: pagePoint.x - viewOrigin.x, y: pagePoint.y - viewOrigin.y };
}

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
  const maxRightUnits = Math.max(...windows.map((win) => win.canvasPosition.x + win.widthUnits));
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
  // Yükseklik genişlikle büyümez: taban kutununki (§3e-2).
  const boxHeightUnits = 1 / boxAspectRatio;

  let fallback: string | null = null;
  for (const win of windows) {
    const withinX = unitX >= win.canvasPosition.x && unitX <= win.canvasPosition.x + win.widthUnits;
    const withinY = unitY >= win.canvasPosition.y && unitY <= win.canvasPosition.y + boxHeightUnits;
    if (!withinX || !withinY) continue;

    if (win.id === selectedWindowId) return win.id;
    if (fallback === null) fallback = win.id;
  }

  return fallback;
}

export interface ViewSize {
  width: number;
  height: number;
}

export interface EdgeInset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}

/**
 * Bir pencerenin WORLD dikdörtgeni (viewport dönüşümünden ÖNCEKİ uzayda,
 * `hitTestWindow`teki aynı uzay) — seçim çerçevesinin taşma payı DAHİL
 * (G10g-3, contract §7m: "kutusu (seçim payı dahil)"). `scrollToRevealWindow`
 * bunu görüntü koordinatına çevirip görünürlüğü kontrol ediyor.
 */
export function windowWorldBox(
  win: PositionedWindow,
  boxWidth: number,
  boxAspectRatio: number,
  padding: { top: number; left: number },
  selectionInset: EdgeInset
): { left: number; top: number; right: number; bottom: number } {
  const boxHeight = boxWidth / boxAspectRatio;
  const left = padding.left + win.canvasPosition.x * boxWidth;
  const top = padding.top + win.canvasPosition.y * boxWidth;

  return {
    left: left - selectionInset.left,
    top: top - selectionInset.top,
    right: left + win.widthUnits * boxWidth + selectionInset.right,
    bottom: top + boxHeight + selectionInset.bottom,
  };
}

/**
 * "Pencere Ekle" sonrası yeni pencere görüntü alanının dışındaysa VIEWPORT'U
 * KAYDIRIR, zoom değişmez (G10g-3, contract §7m). Eksen başına BAĞIMSIZ
 * çalışır — bir eksende kutu zaten görünüyorsa o eksene dokunulmaz:
 *
 * - Kutu (bu eksende) görüntü alanına SIĞIYORSA ama taşıyorsa: TAMAMI
 *   görünecek EN KÜÇÜK kaydırma yapılır (kutu görüntü alanının kenarına
 *   yapışır).
 * - Kutu görüntü alanından BÜYÜKSE (hiç sığmıyor): kutunun sol/üst kenarı
 *   görüntü alanının başına (`0`) hizalanır — usta en azından pencerenin
 *   BAŞLANGICINI görür.
 * - Kutu zaten tamamen görünüyorsa: değişiklik yok (aynı `x`/`y` döner).
 *
 * Yalnız EKLEME eyleminden çağrılır (çağıran taraf); geri al ile gelen
 * pencere için uygulanmaz — contract'ın kendi sınırı, bu fonksiyon o ayrımı
 * bilmiyor, yalnız "bu kutuyu göster" hesabını yapıyor.
 */
export function scrollToRevealWindow(
  worldBox: { left: number; top: number; right: number; bottom: number },
  viewport: ViewportTransform,
  view: ViewSize
): ViewportTransform {
  function axis(worldMin: number, worldMax: number, viewSize: number, translate: number): number {
    if (viewport.scale <= 0) return translate;

    const size = (worldMax - worldMin) * viewport.scale;
    if (size > viewSize) return -worldMin * viewport.scale; // hiç sığmıyor: başa hizala

    const screenMin = translate + worldMin * viewport.scale;
    const screenMax = translate + worldMax * viewport.scale;
    if (screenMin < 0) return translate - screenMin; // soldan/üstten taşıyor
    if (screenMax > viewSize) return translate - (screenMax - viewSize); // sağdan/alttan taşıyor
    return translate; // zaten görünüyor
  }

  return {
    scale: viewport.scale,
    x: axis(worldBox.left, worldBox.right, view.width, viewport.x),
    y: axis(worldBox.top, worldBox.bottom, view.height, viewport.y),
  };
}

/**
 * Parçaların tuvaldeki çizim genişlikleri (§3e-2): önce `weights` oranında
 * dağıtılır; `minWidth`in altında kalan parça `minWidth`e çekilir, kalan
 * genişlik diğer parçalara yine orantılı dağıtılır — gerekirse tekrarlanır.
 * Toplam `drawWidth`e eşittir. Oran yalnız çok dar parçada bozulur (F0-5'in
 * sapması bu kadar).
 *
 * Sınır durumları: `minWidth × n > drawWidth` ise hepsi eşit bölünür (en
 * küçük genişlik sağlanamaz); toplam ağırlık `0` ise (hepsi `0`) eşit bölünür;
 * boş liste boş döner.
 */
export function segmentDrawWidths(weights: readonly number[], drawWidth: number, minWidth: number): number[] {
  const count = weights.length;
  if (count === 0) return [];
  if (drawWidth <= 0) return weights.map(() => 0);
  if (minWidth * count >= drawWidth) return weights.map(() => drawWidth / count);

  const widths = new Array<number>(count).fill(0);
  const pinned = new Array<boolean>(count).fill(false);

  // Her turda en az bir parça sabitlenir, en fazla `count` tur.
  for (let round = 0; round <= count; round += 1) {
    const free = weights.map((_, index) => index).filter((index) => !pinned[index]);
    const pinnedCount = count - free.length;
    const available = drawWidth - pinnedCount * minWidth;
    const freeWeight = free.reduce((sum, index) => sum + weights[index], 0);

    let changed = false;
    for (const index of free) {
      widths[index] = freeWeight > 0 ? (weights[index] / freeWeight) * available : available / free.length;
      if (widths[index] < minWidth) {
        pinned[index] = true;
        changed = true;
      }
    }
    if (!changed) break;
  }

  return widths.map((width, index) => (pinned[index] ? minWidth : width));
}
