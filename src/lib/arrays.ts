/**
 * Yeni dizi aynı ögeleri aynı sırada taşıyorsa **eski diziyi** döndürür.
 *
 * Neden gerekli: `array.map(...)` öge kimliklerini korusa bile **her zaman yeni
 * bir dizi** üretir. Bu iki yerde canımızı yakıyor:
 *
 * 1. **Geri alma (G8).** Geçmiş yığını "bu eylem gerçekten bir şey değiştirdi
 *    mi?" sorusunu `rooms` referansına bakarak cevaplıyor. `map` yüzünden her
 *    eylem yeni referans üretseydi, hiçbir şey yapmayan bir eylem (ör. ilk
 *    parçayı yukarı taşıma denemesi) de geçmişe yazılır ve "Geri Al" ustaya
 *    hiçbir şey olmamış gibi görünürdü.
 * 2. **Gereksiz render.** Değişmemiş bir alt ağaç yeni referans yüzünden
 *    yeniden render olur.
 *
 * Sözleşme: karşılaştırma **sığ**dır (öge referansı). Bu yeterli, çünkü
 * store'un bütün indirgeyicileri değişmeyen ögeyi aynı nesneyle geri veriyor.
 */
export function preserveIdentity<T>(previous: readonly T[], next: T[]): T[] {
  if (previous === next) return next;
  if (previous.length !== next.length) return next;

  for (let index = 0; index < next.length; index += 1) {
    if (previous[index] !== next[index]) return next;
  }

  return previous as T[];
}
