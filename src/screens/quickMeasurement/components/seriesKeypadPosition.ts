import { FIELD_GAP, type Rect, type Size } from '../../../components/shared/keypadPosition';

/**
 * Seri girişin tuş takımı konumu için "sahte" bir alan dikdörtgeni üretir
 * (Sipariş Akışı Tur 2d-d, contract §10l/5 — kural DEĞİŞTİ). Eskiden
 * "+ Genişlik" hücresinin ÖLÇÜLEN dikdörtgeni veriliyordu (contract §10f/3:
 * "ilk açıldığı konumda kalır"); PM cihazda gördü ki bu, hücre ızgaranın
 * ikinci satırındaysa kutunun az önce girilen gözleri örtmesine yol açıyordu.
 * **Yeni kural:** seride kutu her zaman ekranın SAĞ kenarına yaslı, üstü üst
 * barın hemen altında — hücrenin nerede olduğundan bağımsız, sabit.
 *
 * `NumericKeypad`e HİÇ DOKUNULMADI (Tur 2d'nin seri-giriş çözümüyle aynı
 * disiplin — sıfır regresyon riski): kendi `computeKeypadPosition`
 * algoritması (`keypadPosition.ts`) hâlâ tek konum motoru, yalnız ona
 * verilen `fieldRect` gerçek bir alan değil bu fonksiyonun ürettiği sahte
 * dikdörtgen.
 *
 * - **Yatay:** `x = screenSize.width` — gerçek ekran genişliğinin dışında bir
 *   nokta. `computeKeypadPosition`in kendi `maxX` kırpması (`screenWidth -
 *   margin - boxWidth`) bunu OTOMATİK olarak sağ kenara indirger; `boxWidth`i
 *   burada bilmemize gerek YOK (kutunun kendi genişliğini `NumericKeypad`
 *   `LAYOUT.keypadBox`ten kendi hesaplıyor).
 * - **Dikey:** `y = topBarHeight + margin - FIELD_GAP`, `height = 0`.
 *   `computeKeypadPosition`in "alta yerleştir" hesabı `fieldRect.y +
 *   fieldRect.height + FIELD_GAP` — bu üçü toplanınca tam `topBarHeight +
 *   margin`e eşitleniyor. Normal ekran yüksekliklerinde bu her zaman "alta
 *   sığar" dalına düşer (kutu üst barın hemen altında sabit kalır); aksi
 *   durum (ekran çok kısa) `computeKeypadPosition`in kendi savunmasına kalır.
 *
 * Tek göz ve ortak yükseklik düzenlemesi bu fonksiyonu KULLANMAZ — onlar
 * hâlâ düzenlenen alanın gerçek ölçülen dikdörtgenini veriyor (contract:
 * "tek göz/yükseklik düzenlemesi bugünkü gibi").
 */
export function computeSeriesFieldRect(screenSize: Size, topBarHeight: number, margin: number): Rect {
  return {
    x: screenSize.width,
    y: topBarHeight + margin - FIELD_GAP,
    width: 0,
    height: 0,
  };
}
