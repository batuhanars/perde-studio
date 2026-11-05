# Teslim Revize AD: Stor ve Zebrada Jumbo Kasa — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AC. **Migration yok** (seçenek var olan `options` JSON'unda). Kod `mobile/` altında.

Üç commit (jumbo kasa, duvar kağıdı birimi, zebrada motor; hepsi `Teslim AD: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Contract dosyaları commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci, 2026-11-05: stor ve zebra eklerken jumbo kasa evet/hayır. Sahibi: ölçü ekranındaki seçenekler bölümüne.

## 1. Kararlar — KİLİTLİ
1. `StorOptions` ve `ZebraOptions` yeni alan: `jumboFrame: boolean | null`. `null` = seçilmedi, bütün eski kayıtlar böyle okunur (`readOptions`, jaluzideki `zigil` deseni: boolean değilse `null`). Varsayılan `null`.
2. **Arayüz:** `StorRows` ve zebra seçeneklerinde `ChipSection`, başlık `Jumbo Kasa`, çipler `Evet` ve `Hayır`; `zigil` ile aynı davranış (seçili çipe yeniden dokunmak `null`a döner). Yeri: çalışma şekli ve yön satırlarının altında; storda Çıta Adedi'nin üstünde. Zebra için `DriveRows`u saran küçük bir `ZebraRows`. Çip dizisi ikinci kez yazılacağı için `Evet`/`Hayır` listesi tek sabite çıkar, `JaluziRows` da onu kullanır.
3. **Metin:** `optionsSummary` yalnız `true` iken `Jumbo Kasa` yazar; `false` ve `null` yazmaz. Yer: stor ve zebrada sürüş parçalarından sonra, storda çıta ve lazerden önce. Özet, teklif ve föy bu metni kendiliğinden alır.
4. **Para:** seçenek fiyat üretmez, otomatik ek kalem açmaz (`source: 'option'` listesine girmez). Fiyat farkı varsa perdeci elle ek kalem ya da katalogdan girer. Kural uydurulmaz (CLAUDE.md kural 4).
5. **Çizim değişmez.** Tuval ve PDF geometrisi aynen.
6. Dikey stor, jaluzi, plise, tül stor değişmez. Kilitli sipariş koruması var olan yoldan.

**Duvar kağıdı birimi** (perdeci, 2026-11-05: adet ve m² iki birim). Ayrı commit: `Teslim AD: duvar kagidi adet birimi`.
7. `CATALOG_CATEGORIES` içinde `wallpaper`: `allowedUnits: ['m2', 'adet']`, `defaultUnit: 'm2'`. Sıra `UNIT_DISPLAY_ORDER` kuralına uyar.
8. Yeni kod yazılmaz: birim katalog kaydından satıra var olan `pricingForFabric` yoluyla gelir. Adet kaydı seçilince miktar boşalır ve elle girilir, öneri çalışmaz; m² kaydında ve kayıt seçilmemiş satırda en × boy önerisi bugünkü gibi. Rulo ya da adet hesabı uydurulmaz (kural 4). Var olan kayıtlar ve siparişler değişmez. Bu yolda duvar kağıdına özel bir engel çıkarsa dur, PM'e dön.

**Zebrada motor** (perdeci, 2026-11-05: zebrada da motor seçenekleri olur; Revize T2/U1'deki "zebrada motor yok" kararını geri alır). Ayrı commit: `Teslim AD: zebrada motor`.
9. `driveChoices`: `zebra`, stor ve dikey stor ile aynı dala girer (`['manual', 'motor']`). Çalışma Şekli, Motor Tipi, Motor Yönü, özet metni, motor ek kalemi (`syncDriveAddon`), motor silindiri çizimi var olan ortak yoldan gelir; zebraya özel kod yazılmaz. Bu yolda engel çıkarsa dur, PM'e dön. `driveChoices` üstündeki yorum güncellenir.

## 2. Testler
- Zebra motor: `driveChoices` zebrada `['manual', 'motor']`; motor seçimi normalize ile düşmez (`productOptions.test.ts` "zebrada eski motor seçimi düşer" testi tersine döner); motor ek kalemi açılır, başka şekle geçince silinir; özet `Motor · Şarjlı · Sol`.
- Duvar kağıdı: izinli birimler `['m2', 'adet']` (`catalog.test.ts` beklentisi güncellenir); adet kaydı seçilince `pricing.unit` `adet`, miktar `null`, en/boy değişince öneri yazılmaz; kayıt kaldırılınca m²'ye döner ve öneri geri gelir; kaydet-oku döngüsünde birim korunur.
- Eski JSON: `jumboFrame` yokken `null`; geçersiz değer `null`; `true`/`false` korunur; kaydet-oku döngüsü.
- Varsayılanlar stor ve zebrada `null`.
- `optionsSummary`: `true` metne girer ve sıra doğru; `false`, `null` girmez; dikey stor etkilenmez.
- Seçenek değişince ek kalem listesi değişmez.
- Var olan literal testleri yalnız yeni alan için güncellenir; §3'e yazılır.

## 3. Dev notları
- Commit'ler: jumbo kasa `8fb5864`, duvar kağıdı birimi `5b30cd3`, zebrada motor (üçüncü).
- Yeni alan literalleri güncellenen testler (yalnız `jumboFrame: null` eklendi): `windowSketch.test.ts` (ayrıca bir jaluzi literaline `ribbonColor: null`, alan eklenince tür birleşimi daha sıkı denetlendi), `contract.test.ts`, `document.test.ts`, `orderSummary.test.ts`, `productOptions.test.ts`, `layerDetails.test.ts` (`storOptions` yardımcısı ve zebra motor literalleri), `persistence.test.ts`, `migrationV15.test.ts`.
- `YES_NO_CHOICES` sabiti `ProductOptionsContent.tsx`te; `JaluziRows` ve yeni `JumboFrameSection` (stor + `ZebraRows`) kullanır.
- Duvar kağıdı: yalnız `allowedUnits` değişti; `pricingForFabric` yolunda engel çıkmadı. Test `newProducts.test.ts`te (store + `layerToRow`/`rowToLayer` döngüsü).
- Zebra motor: yalnız `driveChoices` ve yorumu; motor silindiri (`layerDetails`), `syncDriveAddon` ve özet zaten ortak yoldan geldi, zebraya özel kod yok.

## 4. PM doğrulaması (emülatör, release APK)
1. Stor ve zebrada Jumbo Kasa bölümü; Evet, Hayır, yeniden dokununca boş. Jaluzi Zıgıl aynı çalışıyor.
2. Evet: özet, teklif ve föyde `Jumbo Kasa`. Hayır: yazmıyor.
3. Ek kalem açılmadı, tutar değişmedi, çizim değişmedi.
4. Force-stop sonrası seçim duruyor; eski siparişte seçim boş.
5. Kilitli siparişte değiştirilemiyor.
6. Katalog → Duvar Kağıdı formunda m² ve adet. Adet kaydı seçilince miktar elle giriliyor, tutar `miktar × birim fiyat`; özet ve teklifte birim adet. m² kaydı ve eski satır öneriyi bugünkü gibi yapıyor. Force-stop sonrası birim duruyor.
7. Zebrada Çalışma Şekli: Manuel, Motor. Motor seçilince Motor Tipi ve Motor Yönü çıkıyor, silindir tuval ve PDF'te çiziliyor, motor ek kalemi açılıyor. Manuel'e dönünce kalem siliniyor, zincir yönü geri geliyor. Force-stop sonrası duruyor.
