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
  /**
   * Çerçevenin YÜKSEKLİĞİ, aynı birimde (`windowFrameHeight(win, baseBoxDp) /
   * baseBoxDp`, §3g-5/4): mekanik satır sayısıyla pencereden pencereye değişir,
   * bu yüzden ortak bir yükseklik parametresi yok.
   */
  heightUnits: number;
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
 * Pencerelerin tuval dünyasındaki GERÇEK sınır kutusu (piksel) — "SIĞDIR"
 * (`useCanvasViewport.fit`) bunu kullanır (contract §7m: "içerik sınırını
 * pencerelerin GERÇEK KONUMLARINDAN hesaplar"). Pencereler mutlak konumlandığı
 * için (hepsi `position:absolute`) kapsayıcının `onLayout` ölçüsü anlamsız.
 *
 * Sınır dünya kökeninden (0,0) ve pencerelerin en küçük/en büyük x,y'sinden
 * oluşur, iç boşluk dahil (Revize AF/4): pencere yukarı ya da sola taşınmışsa
 * (`canvasPosition` negatif) `left`/`top` negatif olur ve SIĞDIR o kadar kayar.
 * Tüm pencereler `x ≥ 0, y ≥ 0` iken kutu bugünkü gibi (0,0)dan başlar.
 */
export interface ContentBounds {
  /** Sol/üst kenarın dünya koordinatı (negatif olabilir). */
  left: number;
  top: number;
  width: number;
  height: number;
}

export function windowsContentBounds(
  windows: readonly PositionedWindow[],
  boxWidth: number,
  padding: { top: number; right: number; bottom: number; left: number }
): ContentBounds {
  if (windows.length === 0) {
    return { left: 0, top: 0, width: padding.left + padding.right, height: padding.top + padding.bottom };
  }

  const minLeftUnits = Math.min(...windows.map((win) => win.canvasPosition.x));
  const minTopUnits = Math.min(...windows.map((win) => win.canvasPosition.y));
  const maxRightUnits = Math.max(...windows.map((win) => win.canvasPosition.x + win.widthUnits));
  const maxBottomUnits = Math.max(...windows.map((win) => win.canvasPosition.y + win.heightUnits));

  // Pencerenin dünya sol kenarı `padding.left + x × boxWidth`; iç boşluk dahil sınır `x × boxWidth`. Pozitif x'te kök (0,0) kalır.
  const left = Math.min(0, minLeftUnits * boxWidth);
  const top = Math.min(0, minTopUnits * boxWidth);
  const right = padding.left + Math.max(maxRightUnits, 0) * boxWidth + padding.right;
  const bottom = padding.top + Math.max(maxBottomUnits, 0) * boxWidth + padding.bottom;
  return { left, top, width: right - left, height: bottom - top };
}

/** Sınır kutusunun boyutu (geriye dönük; `windowsContentBounds`un genişlik ve yüksekliği). */
export function windowsContentSize(
  windows: readonly PositionedWindow[],
  boxWidth: number,
  padding: { top: number; right: number; bottom: number; left: number }
): { width: number; height: number } {
  const { width, height } = windowsContentBounds(windows, boxWidth, padding);
  return { width, height };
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
  windows: readonly PositionedWindow[],
  selectedWindowId: string | null
): string | null {
  if (boxWidth <= 0 || viewport.scale <= 0) return null;

  const worldX = (touchPoint.x - viewport.x) / viewport.scale;
  const worldY = (touchPoint.y - viewport.y) / viewport.scale;

  const unitX = (worldX - padding.left) / boxWidth;
  const unitY = (worldY - padding.top) / boxWidth;
  let fallback: string | null = null;
  for (const win of windows) {
    const withinX = unitX >= win.canvasPosition.x && unitX <= win.canvasPosition.x + win.widthUnits;
    const withinY = unitY >= win.canvasPosition.y && unitY <= win.canvasPosition.y + win.heightUnits;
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
  padding: { top: number; left: number },
  selectionInset: EdgeInset
): { left: number; top: number; right: number; bottom: number } {
  const left = padding.left + win.canvasPosition.x * boxWidth;
  const top = padding.top + win.canvasPosition.y * boxWidth;

  return {
    left: left - selectionInset.left,
    top: top - selectionInset.top,
    right: left + win.widthUnits * boxWidth + selectionInset.right,
    bottom: top + win.heightUnits * boxWidth + selectionInset.bottom,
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
