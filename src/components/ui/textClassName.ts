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
 * İstisna: rastgele RENK değeri (`text-[#5A6A6B]`, `text-[rgba(…)]`) boyut
 * değil renktir; `[#`, `[rgb`, `[hsl` ile başlayanlar boyut sayılmaz.
 */
const TEXT_SIZE_CLASS = /^text-(\[(?!#|rgb|hsl)[^\]]+\]|xs|sm|base|lg|\d*xl)$/;

/** Hizalama sınıfları `text-` ile başlar ama renk değildir (`text-center`). */
const TEXT_ALIGN_CLASS = /^text-(left|center|right|justify|start|end)$/;

/**
 * Yazı rengi sınıfı: `text-` ile başlayan, boyut ya da hizalama olmayan.
 * (Projede `text-` ile başlayan başka sınıf yok; `text-ellipsis` gibi biri
 * eklenirse buraya istisna yazılır.)
 */
function isTextColorClass(token: string): boolean {
  return token.startsWith('text-') && !TEXT_SIZE_CLASS.test(token) && !TEXT_ALIGN_CLASS.test(token);
}

function hasTokenMatching(className: string | undefined, test: (token: string) => boolean): boolean {
  if (className === undefined) return false;
  return className.split(/\s+/).some(test);
}

/**
 * Varyantın sınıf dizgisiyle çağıranın `className`ini birleştirir. İki rakip
 * sınıf aynı anda hiç YAZILMASIN: çağıran bir boyut sınıfı veriyorsa
 * varyantın boyut sınıfı, bir yazı rengi sınıfı veriyorsa varyantın renk
 * sınıfı elenir (Fiyat Düzeltme D4: `text-text` ile `text-primary`
 * çakışınca hangisinin kazanacağı belirsizdi). Geri kalan (font ailesi)
 * korunur.
 */
export function mergeTextClassName(variantClassName: string, className: string | undefined): string {
  const dropSize = hasTokenMatching(className, (token) => TEXT_SIZE_CLASS.test(token));
  const dropColor = hasTokenMatching(className, isTextColorClass);
  const tokens = variantClassName
    .split(' ')
    .filter((token) => !(dropSize && TEXT_SIZE_CLASS.test(token)) && !(dropColor && isTextColorClass(token)));
  return className !== undefined ? [...tokens, className].join(' ') : tokens.join(' ');
}
