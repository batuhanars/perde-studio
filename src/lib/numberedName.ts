/**
 * Sıradaki "<prefix> N" adını üretir.
 *
 * Genelleştirilmiş `Oda N` kuralı (FAZ0 §7b, `measurementStore.ts`'in eski
 * `nextRoomName`'i) — Sipariş Akışı Tur 2'de Hızlı Ölçü'nün `Grup N` adı da
 * BİREBİR aynı kurala uyunca (contract `SIPARIS_AKISI_CONTRACT.md` §10c/1:
 * "`nextRoomName` kopyalanmaz — önek alan tek fonksiyona çevrilip
 * `src/lib/`e taşınır") ikinci bir kopya yazmak yerine önek parametrik
 * hale getirildi (DRY).
 *
 * Numara isim SAYISINDAN türetilmez — `sortIndex`'teki hatanın aynısına
 * düşer: bir isim silinince sayıya göre üretilen bir sonraki numara, hâlâ
 * duran bir isimle çakışabilir (ör. `Oda 1, Oda 2, Oda 3` → `Oda 2` silinir
 * → "2 isim var" denip `Oda 3` üretilirse mevcut `Oda 3` ile çakışır).
 * Bunun yerine mevcut adlar `^<prefix> (\d+)$` kalıbıyla taranır, en büyük
 * numara bulunur, bir fazlası verilir. Elle adlandırılmış isimler (`Salon`,
 * `Üst Taraf`) bu kalıpla eşleşmez, sayıma katılmaz.
 */
export function nextNumberedName(prefix: string, existingNames: readonly string[]): string {
  const pattern = new RegExp(`^${prefix} (\\d+)$`);
  let highestNumber = 0;
  for (const name of existingNames) {
    const match = pattern.exec(name);
    if (match === null) continue;
    // `Number(match[1])` burada bir ölçü değeri değil — regex zaten yalnız
    // rakam yakalıyor — bu yüzden `parseNum`ın kapsamına girmiyor (isterler
    // §7.4 ölçü metni ayrıştırmasıyla ilgili, bu bir sıra numarası).
    const number = Number(match[1]);
    if (number > highestNumber) highestNumber = number;
  }
  return `${prefix} ${highestNumber + 1}`;
}
