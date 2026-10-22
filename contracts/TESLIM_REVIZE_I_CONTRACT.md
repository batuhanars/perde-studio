# Teslim Revize I: Oda Başına Rustik Sayımı, Rustikte Yalnız mt — Contract

**Tarih:** 2026-10-22 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize H (`fe6a31f`, versionCode 2). **Migration yok.** Kod `mobile/` altında.

Her iş ayrı commit (`Teslim I1: ...` …). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre dokunmaz.** Satır sonlarını koru.

Kaynak: sahibi ↔ perdeci (2026-10-22, H ekran görüntüleri beğenildi). "Metre × adet" = **kaç adet rustik, toplam kaç metre**: sipariş özetinde ve belgelerde sayım. Fiyat değişmez (metre × birim fiyat). H §5/1 bununla kapanır.

## 1. Ne var, ne yok
**Var:** I1 oda başına rustik sayımı (Sipariş Özeti + teklif + imalat föyü), I2 rustik kaydında yalnız mt, I3 belgede rustik ölçüsü yalnız uzunluk.
**Yok:** fiyat formülünde değişiklik · rustik satırlarının birleştirilmesi (satırlar H2/6'daki gibi ayrı ayrı kalır) · sipariş geneli toplam satırı · migration · veri silme.

## 2. Kararlar — KİLİTLİ (sahibi, 2026-10-22)

### I1 · Oda başına sayım
1. Bir odada **siparişe dahil** (B-g, `isIncluded`) en az bir rustik varsa, o odanın rustik satırlarından sonra (odanın satır listesinin sonunda) tek bilgi satırı: **"Rustik toplamı: 2 adet · 6,40 mt"**.
2. **Adet** = odadaki dahil rustik katmanı sayısı (bütün pencereler). **Metre** = bu rustiklerin **miktarlarının** (`pricing.quantity`, fiyatlanan değer; uzunluk değil, perdeci yuvarlıyor) toplamı, yalnız birimi `mt` olanlar. Biçim mevcut `formatQuantity` çıktısı (satırdaki miktarla aynı görünüm).
3. Miktarı `null` olan dahil rustik adetle sayılır, metreye girmez; satırın sonuna **" · 1 rustiğin metresi yok"** (sayıyla). Hiçbirinin miktarı yoksa metre kısmı yazılmaz: "Rustik toplamı: 2 adet · 2 rustiğin metresi yok".
4. Birimi `adet` olan eski rustik (yalnız emülatör test verisi, I2 sonrası yeni oluşmaz) adetle sayılır, metreye girmez, uyarı eklenmez.
5. Satırın tutarı yok (bilgi satırı); oda ara toplamını ve genel toplamı **etkilemez**.
6. **Tek fonksiyon:** `src/domain/` altında `roomRustikTally(room) → { count, meters, missingMeters } | null` ve metin üreten `rustikTallyText(tally)`. Sipariş Özeti oda kartı (`RoomGroupCard`), teklif ve imalat föyü (`document.ts` → `DocRoom`'a isteğe bağlı `rustikTally: string | null`, HTML şablonu) aynı metni okur.
7. Görünüm: Sipariş Özeti'nde odanın satırlarının altında ikincil metin (mevcut not/ikincil metin stili, yeni renk yok). PDF'te oda bloğunun sonunda, ara toplamdan önce, satır yazısından küçük/soluk (mevcut ikincil stil). Teklif ve imalat föyünde aynı.
8. Test: iki pencereli odada 3 rustik (biri dahil değil) → 2 adet; metre toplamı; null miktar uyarısı; hiç metre yok; adet birimli eski kayıt; rustiksiz oda → satır yok; belgelerde satırın oda başına çıkması.

### I2 · Rustik kaydında yalnız mt
Kumaş ve Fiyat penceresinden rustik için açılan "+ Yeni Rustik" formunda birim çipi yalnız **mt** (H4/1'deki `allowedUnits` `['mt']`'ye döner). Rustik katalog listesi yalnız `mt` kayıtlarını gösterir. Veri alanı (`pricing.unit`, `quantity_unit`) ve `layerQuantityUnit` **kalır** (eski kayıtlar bozulmaz, gerekirse geri açılır). Var olan `adet` birimli rustik katman/kaydı değiştirilmez, silinmez; panelde ve özette olduğu gibi görünür.
- Aynı yerde küçük düzeltme (H 4a gözlemi): rustikten açılan formun başlığı **"Yeni Rustik"** (kumaştan açılınca "Yeni Kumaş" aynen).

### I3 · Belgede rustik ölçüsü yalnız uzunluk (2026-10-22 ek, sahibi)
Teklif ve imalat föyünün ÖLÇÜ sütununda rustik **"320"** yazar ("320 × —" değil): yüksekliği olmayan üründe "× yükseklik" kısmı basılmaz. Uzunluk boşsa "—". Yalnız rustik; diğer ürünler aynen. Tek yer `document.ts` ölçü kurulumu (`DocMeasure`) ve PDF şablonu; test.

## 3. PM doğrulaması (emülatör, release)
- I1: emülatördeki sipariş #1 (Oda 1: Sol+Sağ Fon rustiği 3,20 mt, tül rustiği adet test kaydı) → özette "Rustik toplamı: 2 adet · 3,20 mt"; tül rustiğini mt kaydına çevirip 3,20 → "2 adet · 6,40 mt"; bir rustiği "Siparişe dahil" kapalı → "1 adet · 3,20 mt"; teklif ve imalat föyü PDF'inde aynı satır (sipariş kilitlenir, test verisi).
- I2: "+ Yeni Rustik" başlık "Yeni Rustik", birim yalnız mt.

### 3a. PM doğrulaması sonucu (2026-10-22, emülatör, release `0b96427` + H2d `624d6d8`)
tsc temiz, jest 1429/1429 (H2d regresyon testleriyle). Sipariş #1, Oda 1: Rustik · Tül (3,20 mt), Rustik · Sol Fon (eski adet kaydı, 2 adet), Rustik · Sağ Fon (mt, miktar boş).
- I1: özet "Rustik toplamı: 3 adet · 3,20 mt · 1 rustiğin metresi yok"; Sağ Fon uzunluk 320 → "3 adet · 6,40 mt"; **force-stop + yeniden açılış** → aynı satırlar, aynı sayım; Tül rustiği "Siparişe dahil" kapalı → "2 adet · 3,20 mt". Sipariş kilitlendi (test verisi, firma adı "Test Perde"): teklif PDF'inde ve imalat föyünde oda bloğunun altında "Rustik toplamı: 2 adet · 3,20 mt"; dahil olmayan tül rustiği teklifte "bilgi için fiyat" bölümünde, sayıma girmiyor. PDF çiziminde (H7) her fonun rustiği kendi fonunun kenarlarında, dahil olmayan tül rustiği bir kat aşağıda soluk.
- I2: "+ Yeni Rustik" başlığı "Yeni Rustik", birim yalnız mt; rustik listesinde adet kaydı (Valens Uclu) yok.
- Küçük gözlem: PDF ÖLÇÜ sütununda rustik "320 × —" → I3 ile "320" (`d543b4a`, emülatörde teklif PDF metninde doğrulandı; jest 1431/1431).

## 4. Dev notları
- I1: sayım fonksiyonları `src/domain/rustikTally.ts`te (`roomRustikTally`, `rustikTallyText`); `SummaryRoomGroup.rustikTally` ve `DocRoom.rustikTally` metni taşır, ekran ve iki PDF aynı metni okur.
- I1: PDF'te oda ara toplamı oda başlık şeridinde (sağda) durduğundan "ara toplamdan önce" yerleşimi şöyle uygulandı: sayım satırı oda bloğunun en sonunda (pencerelerin altında); şerit değiştirilmedi. Özet ekranında oda kartının satırlarının altında, kartın içinde.
- I1: `adet` birimli rustik miktarı boş olsa da uyarı eklenmez (yalnız `mt` ve miktar `null` uyarı üretir). Hiç `mt` kaydı yoksa metre kısmı yazılmaz ("Rustik toplamı: 1 adet").
- I2: `FabricFormBox`a isteğe bağlı `newTitle` eklendi (varsayılan "Yeni Kumaş"); rustikten "Yeni Rustik". Yeni dosya/test yok, bileşen testi altyapısı olmadığından ekran doğrulaması PM'de.
