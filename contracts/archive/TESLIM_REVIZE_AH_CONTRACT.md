# Teslim Revize AH: Ürün Ekle'de Bileşenler — Contract

**Tarih:** 2026-11-05 · **PM:** Opus · **Dev:** Sonnet
**Önce:** Revize AG. **Migration yok** (seçenek `options` JSON'unda, kalem `layer_addons`ta). Kod `mobile/` altında.

Dört commit, her biri bir bölüm, sırayla (`Teslim AH: ...`). Her commit öncesi `mobile/` içinde `npx tsc --noEmit` temiz, `npx jest` tamamı geçer. **Dev push etmez, emülatöre ve adb'ye dokunmaz, Gradle çalıştırmaz, sürüm artırmaz, paket eklemez.** Satır sonlarını koru. Yalnız satır sonu farkıyla `M` görünen test dosyalarını commit'e katma: `git add` dosya adıyla. Contract dosyası commit edilmez. Contract dışına çıkma ihtiyacı olursa dur, PM'e dön.

Kaynak: perdeci ve sahibi 11-05. Perdeci bu seçenekleri Ürün Ekle'den, perde seçerek eklemek istiyor; toplamanın kendi kumaşı var, katalogdan marka ve model, birim adet. Sol + sağ toplama 2 adet. Fiyat ve birim perdecinin katalogundan gelir, kural yazılmaz (kural 4). Düzenleme ve kaldırma perdenin Seçenekler penceresinde kalır. Var/yok mantığı: eklenmediyse yoktur.

Kapsam dışı: fon rengi, lazer, çıta, açılma, plise türü ve kasa rengi seçeneklerde kalır. Tül düzeni, kurdele aralığı ayarı bu turda değil.

## 1. Seçeneklerde var/yok
1. `DriveRows`: `Çalışma Şekli` çiplerinde `Manuel` yok (`driveChoices` filtrelenir, `manual` eski veri için geçerli değer kalır, `normalizeDrive` silmez). Seçili çipe dokunmak `kind: null` yapar. `null` ve `manual` ikisi de manuel sayılır: `Zincir Yönü` satırı görünür (var olan `needsSide`), çip seçili görünmez.
2. `driveParts`: `manual` metne yazılmaz, eski kayıtta da. `Zincir Sağ` yazmaya devam eder. Motor ve Redüktör aynı.
3. `Zıgıl` ve `Jumbo Kasa`: Evet/Hayır çipleri yerine `SwitchRow`. Açık `true`, kapalı `null` yazar. Eski `false` kapalı görünür, özet zaten yazmaz. `YES_NO_CHOICES` ölü kalırsa kalkar.
4. Çizim değişmez.

## 2. Ek kalem kuralları (`layerAddons`, `productOptions`)
1. **Kalem tabanları.** Katmanda açık olan tabanlar: fon `Toplama`, `Bordür`, `Saçak`, `Bulyon`; tül `Toplama`; jaluzi `Zıgıl`; stor ve zebra `Jumbo Kasa`. Kalem adı taban ya da `Taban · katalog etiketi`.
2. `syncOptionAddons`: seçenek kapanınca o tabanın `source: 'option'` kalemi silinir (ad eşit ya da `Taban · ` ile başlar). Otomatik fiyatsız kalem yalnız `Toplama`, `Bordür`, `Saçak`, `Bulyon` için açılır, geçiş kuralı aynı (eski siparişe geriye dönük kalem yok). `Zıgıl` ve `Jumbo Kasa` kendiliğinden kalem açmaz. Aynı tabanın kalemi varsa ikincisi açılmaz.
3. **Toplama miktarı.** Fon 1 adet, tül `left` ve `right` 1 adet, `both` 2 adet. Tülde taraf değişince miktar yalnız birim `adet` ve miktar eski adede eşitse güncellenir; elle değiştirilene dokunulmaz.
4. `syncDriveAddon`: motor kaleminin adı yalnız otomatik addaysa (`Motor` ya da `Motor · Motor Tipi`) motor tipiyle güncellenir. Katalogdan gelmiş ada dokunulmaz, fiyat kalır. Kind değişince `drive` kalemi bugünkü gibi silinir. Redüktör kendiliğinden kalem açmaz.
5. Bu bölümün sonunda arayüz değişmez, yalnız Seçenekler'den Toplama açılınca kalem doğar.

## 3. Saf bileşen kuralı ve store (`domain/layerComponents.ts`)
1. `LayerComponent = 'gather' | 'motor' | 'reducer' | 'border' | 'fringe' | 'pompom' | 'ribbon' | 'jumbo' | 'zigil'`. Etiketler tek yerde, sıra: Toplama, Motor, Redüktör, Bordür, Saçak, Bulyon, Kurdele, Jumbo Kasa, Zıgıl.
2. `componentTargets(layers, component)`: eklenebilir katmanlar, pencere sırasıyla. Toplama: toplaması olmayan tül ve fon. Motor: `driveChoices` içinde motor olan ve motorlu olmayan. Redüktör: aynı kural (bugün yalnız jaluzi). Tül storda yalnız başlangıç bölmesi (`optionsOwner`). Bordür, Saçak, Bulyon: o süsü olmayan fon. Kurdele, Zıgıl: onu taşımayan jaluzi. Jumbo: taşımayan stor ve zebra. Plise, güneşlik, rustik, duvar kağıdı yok.
3. `componentDetailKind(component, layer)`: `gatherSide` (tül: Sol, Sağ, Sol + Sağ), `side` (Motor, Redüktör, Bordür, Saçak, Bulyon: Sol, Sağ), `color` (Kurdele), `none` (fon toplaması, Jumbo, Zıgıl).
4. `componentUsesCatalog(component)`: Kurdele hariç hepsi.
5. `applyLayerComponent(layers, layerId, component, detail, pick)`: `detail` taraf ya da renk, `pick` `{ label, unit, unitPrice } | null`. Var olan `applyOptionsPatch` üstünden seçeneği yazar, sonra:
   - `pick` varsa kalem adı `Taban · label` (Motor için `Motor · label`, Redüktör için `Redüktör · label`), birim ve birim fiyat kopya. Miktar: birim `adet` ise §2/3'teki adet, Motor, Redüktör, Jumbo, Zıgıl 1; birim `mt` ya da `m2` ise `null`. Otomatik kalem varsa onun alanları güncellenir, yoksa eklenir. Motor ve Redüktör `source: 'drive'`, öbürleri `option`.
   - `pick` yoksa yalnız §2'deki otomatik davranış.
   Hedef uygun değilse aynı dizi döner.
6. Store: `addLayerComponent(windowId, layerId, component, detail, pick)` tek `mutate`: geri al tek adım, kilit koruması var olan.
7. Fiyat üretilmez: katalog fiyatı boşsa `null`.

## 4. Ürün Ekle arayüzü
1. `ProductPicker`e `Bileşen` grubu, üç grubun altında (`Kumaş`, `Mekanik`, `Diğer`, `Bileşen`). Ad bilinçli: `Aksesuar` Özet'teki sipariş listesi ve katalog sekmesi demek, aynı kelime iki kavrama verilmez. Hedefi yoksa düğme pasif (var olan pasif görünüm).
2. Akış yeni dosyada (`ComponentAddFlow.tsx`), `ProductPicker` şişmez; başlık `Toplama · Perde` gibi:
   - **Perde:** `componentTargets`, ürün listesindeki adlarla (`Fon 1`, `Tül 1`, `Jaluzi 1`, var olan ad yardımcısı). Tek hedef varsa adım atlanır.
   - **Detay:** `gatherSide` ya da `side` çipleri. Motor ve Redüktörde ek `Yönsüz Devam`. `color`: `Renk Seç` (`ColorPickerModal`) ve `Renksiz Ekle`. `none`: adım yok.
   - **Katalog:** `Katalogdan Seç` (`CatalogPickModal`, `side_product`, başlık `Yan Ürün Kataloğu`, `+ Yeni` var olan) ve `Katalogsuz Ekle`. Seçince `markFabricUsed`.
3. Son adımda `addLayerComponent`, pencere kapanır. Kapat her adımda hiçbir şey yazmaz. Her açılış temiz başlar.
4. `Boş camların hepsine` anahtarı Bileşen grubunu etkilemez.
5. Ölçüler `TOUCH` ve var olan düzenden; piksel sabiti yok.

## 5. Testler
- `driveParts`: eski `manual` metinsiz, zincir yazıyor; çip listesinde Manuel yok, `manual` kaydı korunuyor; `driveAllowsChain` aynı.
- Zıgıl ve Jumbo: `null`, `false`, `true` okuma; özet.
- Kalem: fon ve tül toplaması kalem açıyor, `both` 2 adet, taraf değişimi ve elle değişmiş miktar; kapanınca taban ve `Taban · etiket` siliniyor; eski sipariş geriye dönük kalem almıyor.
- Motor: otomatik ad güncelleniyor, katalog adı korunuyor, fiyat kalıyor.
- `componentTargets`: her bileşen; tül stor yalnız başlangıç; hazır olan listelenmez; plise yok.
- `applyLayerComponent`: seçimli, seçimsiz; adet ve metre miktarı; fiyatı boş katalog; uygunsuz hedef aynı dizi; çift kalem yok.
- Store: tek geri al adımı, kilitli no-op, kalıcılık (rows gidiş-dönüş, ad ve kaynak).

## 6. Dev notları
Dört commit: dfc0c87 (§1), e8e9aa4 (§2), e846f31 (§3), ae6b6d2 (§4). Her birinde tsc temiz, jest tamamı geçti (son: 119 suite, 1970 test). Emülatör/cihaz doğrulaması yapılmadı.

- §1: `driveChoices` geçerli değerleri aynen tutuyor (manual dahil, `normalizeDrive` silmez); arayüz çipleri için yeni `driveChipChoices` (manual filtreli). `YES_NO_CHOICES` kalktı. Mevcut testlerde "Manuel" özet beklentileri güncellendi (artık yazılmıyor).
- §2: `layerDecorationNames` yerine `layerAddonBases` (productOptions.ts); `AUTO_ADDON_BASES` = Toplama + üç süs. `syncOptionAddons` taban/`Taban · etiket` eşlemesi, tül taraf değişiminde miktar güncellemesi. `syncDriveAddon`: kind değişince eski drive kalemi silinip taze açılıyor (redüktör -> motor eskiden redüktör kalemini yeniden adlandırırdı); yalnız güç değişince ad otomatikse güncelleniyor. `decorationAddons.test.ts`: "ilgisiz seçenek" olarak kullanılan fon `gather: true` artık kalem açtığı için `color` ile değiştirildi (iki satır).
- §3: `domain/layerComponents.ts`. Bordür/Saçak/Bulyon yön olmadan yazılamaz (detay yoksa aynı dizi döner); Motor/Redüktör yönsüz olabilir. Kurdele detayı renk (hex) ya da `null`. Mağaza testi `persistence/layerComponentPersistence.test.ts`.
- §4: `ComponentAddFlow.tsx` yeni, `ChoiceButton` ayrı dosyaya çıktı (picker ve akış ortak kullanıyor). Pencere başlığı `Toplama · Perde / Detay / Katalog`. Kurdele renk seçilince ya da renksizde hemen eklenir (katalog adımı yok). Kapat hiçbir şey yazmaz; yazma yalnız son adımda.
- Satır sonu: çalışma kopyasında karışık (CRLF/LF); her dosya kendi özgün sonuyla bırakıldı, yeni dosyalar CRLF.

## 7. PM doğrulaması (emülatör, release APK)
1. Eski sipariş: `Manuel` kayıtlı perde, zıgıl Hayır, jumbo Hayır okunuyor; fiyatlar ve toplam aynı.
2. Seçenekler: Motor, Redüktör; ikisi de yokken Zincir Yönü. Zıgıl ve Jumbo anahtar.
3. Fon ve tül Toplama: katalogdan, 1 ve 2 adet, özet ve teklif; çizim doğru. Katalogsuz: fiyatsız kalem.
4. Motor: iki stor varken perde listesi, tek perdede atlama, yön, silindir çizimi, kalem.
5. Bordür, Saçak, Bulyon metre kaydıyla: miktar boş, perdeci yazıyor.
6. Kurdele renkli, renksiz; kalem yok. Jumbo, Zıgıl katalogsuz: kalem yok, özette yazı var.
7. Hedef yokken pasif. Kilitli sipariş. Geri Al tek adım. Force-stop.
8. Seçeneklerden kaldırma: kalem de gidiyor.
