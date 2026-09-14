/**
 * `AppText`in sınıf birleştirme mantığı — SAF fonksiyon, `AppText.tsx`den
 * ayrı dosyada (diğer geometri dosyalarıyla aynı gerekçe: RN import eden
 * dosya test edilirken render ağacı yüklenmesin).
 *
 * **Kök neden (G10g-4, contract §7m).** `TopBar`da `AppText variant="body"`
 * (`text-base`) ile çağıranın verdiği `className="text-[22px]"` aynı stile
 * (fontSize) yazıyordu ve NativeWind'de `text-base` kazanıyordu — `className`
 * dizide SONRA gelmesine rağmen. `PropertiesPanelHeader`de ADLI bir sınıfla
 * (`text-xl`) aynı çakışma sorunsuzdu; yani adlı sınıflar birbirini
 * beklendiği gibi eziyor, yalnız adlı-vs-rastgele çakışmasında adlı olan
 * kazanıyor. **Düzeltme:** iki rakip sınıf aynı anda hiç YAZILMASIN —
 * çağıran kendi boyutunu veriyorsa varyantın boyut sınıfı baştan elenir,
 * kazanan/kaybeden belirsizliği ortadan kalkar.
 */

/**
 * Tailwind'in yazı BOYUTU sınıfları — adlı ölçek (`text-base`, `text-xl`, …)
 * ya da rastgele değer (`text-[22px]`). Renk sınıfları da `text-` ile
 * başlıyor (`text-primary`, `text-text-muted`) ama bunlarla ÇAKIŞMAZ; ölçek
 * adları (`xs/sm/base/lg/xl/2xl…`) ve `[...]` biçimi bu adlarla üretilemez.
 */
const TEXT_SIZE_CLASS = /^text-(\[[^\]]+\]|xs|sm|base|lg|\d*xl)$/;

function hasTextSizeOverride(className: string | undefined): boolean {
  if (className === undefined) return false;
  return className.split(/\s+/).some((token) => TEXT_SIZE_CLASS.test(token));
}

/**
 * Varyantın sınıf dizgisiyle çağıranın `className`ini birleştirir. Çağıran
 * bir boyut sınıfı veriyorsa (adlı ya da rastgele), varyantın KENDİ boyut
 * sınıfı elenir — geri kalan (font ailesi, renk) korunur.
 */
export function mergeTextClassName(variantClassName: string, className: string | undefined): string {
  const variantTokens = variantClassName.split(' ');
  const tokens = hasTextSizeOverride(className)
    ? variantTokens.filter((token) => !TEXT_SIZE_CLASS.test(token))
    : variantTokens;
  return className !== undefined ? [...tokens, className].join(' ') : tokens.join(' ');
}
