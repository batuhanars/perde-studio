/**
 * Müşteri bilgi kartının üst satır yerleşimi (Sipariş Akışı contract §7b,
 * §7b-3). Saf fonksiyon — `customerGridLayout.ts` ile aynı gerekçe: RN'den
 * habersiz, testle doğrulanır.
 *
 * **Kök neden (§7b-3, cihazda ölçüldü — 2560x1600 / 1280dp).** İlk sürümde
 * üst satır `flex-row flex-wrap`ti ve avatar+sütun bloğuna hiçbir genişlik
 * kısıtı konmamıştı. Sütunlar `flexBasis 160/220` + `flexGrow 1/1.4` ile
 * tanımlıydı; genişliği BELİRSİZ bir kapsayıcı içinde `flexGrow` basis'i
 * aşıp mevcut alanın tamamını yiyor — `uiautomator` ölçümü: Telefon sütunu
 * 424.5dp (basis 160), Adres sütunu 517dp (basis 220) ve sağ kenarı 1280dp,
 * yani ⋮ düğmesinin altından taşıyor. Blok satırın tamamını kaplayınca
 * `flex-wrap` düğme grubunu alt satıra, SOLA atıyordu (ölçülen: Ara
 * 238..349, Konum 359.5..470 — tam `232dp`, grubun `minWidth`i).
 *
 * Bu, `computeCardWidth`in çözdüğü hatanın (§7a-4 madde 2) aynı ailesi:
 * **`flexGrow`un satırı doldurması**. Çözüm de aynı: genişlik `flexGrow`a
 * ya da `flex-wrap`e bırakılmaz, ÖLÇÜLÜR ve karar burada verilir. Üst satır
 * artık sarmıyor (`flex-wrap` kalktı) — düğme grubu sabit genişlikte, bilgi
 * bloğu `flex-1` ile kesin kalan alanda; düğmelerin "kendiliğinden" alt
 * satıra düşmesi artık mümkün değil. Alta inme yalnız bu fonksiyonun
 * kararıyla, gerçekten dar ekranda olur.
 */

/** Avatar kenarı (contract §7b: "Avatar 66x66"). */
export const AVATAR_SIZE = 66;

/** Avatar ile bilgi sütunları arası boşluk (contract §7b iç boşluk ailesi). */
export const AVATAR_GAP = 20;

/** İki bilgi sütunu arası boşluk (contract §7b: "aralık 20"). */
export const COLUMN_GAP = 20;

/**
 * Telefon ve Adres sütunlarının taban genişlikleri (contract §7b "1fr ·
 * 1.4fr" oranının `flexBasis` karşılığı — Müşteri No §9-2 gereği
 * çizilmediği için üç sütun ikiye indi).
 */
export const PHONE_COLUMN_BASIS = 160;
export const ADDRESS_COLUMN_BASIS = 220;

/**
 * Ara/Konum grubunun yan yana yerleşimdeki sabit genişliği. Contract sayı
 * vermiyor ("yükseklik 56, iç boşluk 0/22"), bu DEV kararı — düğme grubunun
 * ilk sürümdeki `minWidth`i korundu ki PM'in §7b-3'te görsel olarak
 * onayladığı düğme görünümü (iki eşit düğme, 111 + 12 + 111) DEĞİŞMESİN;
 * §7b-3'te düzeltilmesi istenen tek şey grubun YERİYDİ.
 */
export const ACTIONS_WIDTH = 232;

/**
 * Üst satırın üç kardeşi (bilgi bloğu · düğme grubu · ⋮) arasındaki boşluk —
 * `CustomerInfoCard`taki `gap-3`ün sayısal karşılığı. Satır artık sarmadığı
 * için tek bir aralık var; iki ayrı `gap` sabiti tutmak (eski `gap-6` +
 * `gap-3`) birinin değişip öbürünün unutulmasına açık olurdu.
 */
export const ROW_GAP = 12;

/** ⋮ düğmesinin dokunma hedefi (F0-10: en az 44dp). */
export const MORE_BUTTON_WIDTH = 44;

/**
 * Bilgi bloğunun (avatar + iki sütun) altına inemeyeceği genişlik. Tek tek
 * sabitlerden TÜRETİLİR, elle yazılmış bir sayı değil — biri değişince eşik
 * kendiliğinden doğru kalır.
 */
export const MIN_INFO_WIDTH =
  AVATAR_SIZE + AVATAR_GAP + PHONE_COLUMN_BASIS + COLUMN_GAP + ADDRESS_COLUMN_BASIS;

interface CustomerInfoRowMetrics {
  /** Üst satırın ölçülen genişliği (dp) — kartın iç boşluğu düşülmüş hâli. */
  rowWidth: number;
  /** Bilgi bloğunun taban genişliği; varsayılan `MIN_INFO_WIDTH`. */
  minInfoWidth?: number;
  /** Düğme grubunun yan yana yerleşimdeki genişliği; varsayılan `ACTIONS_WIDTH`. */
  actionsWidth?: number;
}

/**
 * Ara/Konum grubu alt satıra inmeli mi?
 *
 * Kural (contract §7b/§7b-3): düğmeler bilgi bloğuyla AYNI satırda, sağda
 * durur; alt satıra **yalnız** bilgi bloğuna taban genişliği bile kalmayan
 * gerçekten dar ekranda iner.
 *
 * Ön koşul yok — her girdi geçerli; ölçülmemiş (`0`) ya da savunma amaçlı
 * negatif genişlikte `false` döner: hedef cihaz geniş tablet (1280dp), ilk
 * karede yığılmış çizip sonra yan yana atlamak gereksiz bir sıçrama olurdu.
 * `onLayout` bir kare sonra gerçek genişliği verir ve karar kesinleşir.
 */
export function shouldStackCustomerActions({
  rowWidth,
  minInfoWidth = MIN_INFO_WIDTH,
  actionsWidth = ACTIONS_WIDTH,
}: CustomerInfoRowMetrics): boolean {
  if (rowWidth <= 0) return false;

  // Satır: [bilgi bloğu] gap [düğme grubu] gap [⋮]
  const availableForInfo = rowWidth - ROW_GAP - actionsWidth - ROW_GAP - MORE_BUTTON_WIDTH;

  return availableForInfo < minInfoWidth;
}
