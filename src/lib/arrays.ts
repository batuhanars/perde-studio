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

/**
 * Bir diziyi gösterim sırasıyla aynı şekilde, 0..n-1 aralığında kesintisiz
 * yeniden numaralar (G1 denetimi, madde 2; G5a'da genişlik parçalarına,
 * Sipariş Akışı Tur 2a'da Hızlı Ölçü'nün grup/göz listelerine de
 * uygulanmak üzere genelleştirildi — bu yüzden `measurementStore.ts`
 * (oda/pencere) ve `quickMeasurement.ts` (grup/göz) İKİSİ de buradan
 * kullanır, kopyalanmaz).
 *
 * Neden gerekli: `sortIndex` isterler §5'in sıralama alanı, Faz 1'de
 * SQLite'a yazılıp imalat föyünün satır sırasını belirleyecek. Diziden bir
 * öge silindiğinde geri kalanların `sortIndex`'i olduğu gibi bırakılırsa
 * boşluk kalır; yeni bir öge `array.length`'ten `sortIndex` alınca da bu
 * boşluğun ötesindeki bir değerle çakışabilir. `ORDER BY sort_index` bu
 * durumda belirsiz sonuç verir. Bu yüzden her ekleme/silme/sıralamadan
 * sonra tüm dizi burada yeniden numaralanır — çağıran taraf `sortIndex`
 * hesaplamaz.
 */
export function reindex<T extends { sortIndex: number }>(items: T[]): T[] {
  return preserveIdentity(
    items,
    items.map((item, index) => (item.sortIndex === index ? item : { ...item, sortIndex: index }))
  );
}
